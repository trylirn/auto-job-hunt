// Free-account hooks (Isaac 2026-12-29, RemJobs-style): partial job
// posts, 2 free resume checks, opt-in daily new-jobs email.
// Members: full description + apply link + contacts + unlimited checks.
// Paid featured jobs stay free for everyone (membership.js).

export const FREE_RESUME_CHECKS = 2;
export const PREVIEW_CHARS = 1400;

const stripTags = (s) => String(s || "")
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n\n")
  .replace(/<br\s*\/?>/gi, "\n")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">").replace(/&#39;|&apos;/gi, "'").replace(/&quot;/gi, '"')
  .replace(/\b(?:https?:\/\/|www\.)[^\s<]+/gi, "")
  .replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

/** First part of a job description for free/signed-out readers.
 * Same truncation for crawlers and people (no cloaking): title,
 * company, eligibility and this preview stay indexable; the rest,
 * apply link and contacts are members-only. */
export function previewDescription(raw, limit = PREVIEW_CHARS) {
  const text = stripTags(raw);
  if (text.length <= limit) return { text, truncated: false };
  let cut = text.slice(0, limit);
  const para = cut.lastIndexOf("\n\n");
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (para > limit * 0.5) cut = cut.slice(0, para);
  else if (sentence > limit * 0.5) cut = cut.slice(0, sentence + 1);
  else cut = cut.replace(/\s+\S*$/, "");
  return { text: cut.trim() + " …", truncated: true };
}

export function resumeAllowance(used, isMember) {
  if (isMember) return { unlimited: true, limit: null, used: used || 0, remaining: null };
  const u = Math.max(0, Number(used) || 0);
  return { unlimited: false, limit: FREE_RESUME_CHECKS, used: u,
    remaining: Math.max(0, FREE_RESUME_CHECKS - u) };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Daily digest email (HTML + text). Clickable anchors only, no raw URLs
 * in the HTML body; unsubscribe link is per-recipient. */
export function buildDailyDigest(jobs, { unsubscribeUrl, dateLabel } = {}) {
  const items = (jobs || []).slice(0, 10);
  const subject = `New remote jobs today${dateLabel ? ` — ${dateLabel}` : ""} (${items.length})`;
  const rows = items.map((j) => {
    const url = `https://eplicant.com/job/${encodeURIComponent(j.slug || j.id)}?utm_source=daily-email&utm_medium=email&utm_campaign=daily-new-jobs`;
    const meta = [j.company, j.location, j.salary].filter(Boolean).join(" · ");
    return `<li style="margin:0 0 14px"><a href="${esc(url)}" style="font-weight:600;color:#c2410c">${esc(j.title)}</a><br><span style="color:#444">${esc(meta)}</span></li>`;
  }).join("");
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#111">
<p>Here are the newest fully remote jobs on Eplicant, each labelled by who can apply:</p>
<ul style="padding-left:18px">${rows}</ul>
<p><a href="https://eplicant.com/remote-jobs?utm_source=daily-email&utm_medium=email&utm_campaign=daily-new-jobs">Browse all new remote jobs</a></p>
<p style="color:#666;font-size:13px">You asked for a daily new-jobs email from Eplicant. <a href="${esc(unsubscribeUrl || "https://eplicant.com/newsletter")}">Unsubscribe from the daily email</a> any time. The weekly newsletter is separate.</p>
</div>`;
  const text = ["Newest fully remote jobs on Eplicant:", "",
    ...items.map((j) => `- ${j.title} — ${[j.company, j.location].filter(Boolean).join(", ")}`),
    "", "Browse all: https://eplicant.com/remote-jobs",
    unsubscribeUrl ? `Unsubscribe from the daily email: ${unsubscribeUrl}` : ""].join("\n");
  return { subject, html, text };
}

/** Send one transactional email via Plunk. Returns {configured,sent}.
 * Plunk transactional endpoint: POST {host}/v1/send with the secret key.
 * PLUNK_API_URL is shared with the newsletter code, which posts
 * {PLUNK_API_URL}/contacts — so the live value ends in /v1 (giving
 * /v1/contacts), while the docs/example value is the bare host. Strip a
 * trailing /v1 before appending /v1/send so both forms work; without
 * this the pitch/digest send hit /v1/v1/send and 404'd.
 * Never throws for missing config — caller queues/logs. */
export async function sendViaPlunk(env, { to, subject, html, text, replyTo, subscribed }, fetchImpl = fetch) {
  const apiUrl = String(env.PLUNK_API_URL || "").trim()
    .replace(/\/+$/, "").replace(/\/v1$/i, "");
  const key = String(env.PLUNK_SECRET_KEY || env.PLUNK_API_KEY || "").trim();
  let ok = false;
  try { ok = new URL(apiUrl).protocol === "https:"; } catch { ok = false; }
  if (!ok || !key || key.startsWith("pk_")) return { configured: false, sent: false };
  const from = String(env.PLUNK_FROM_EMAIL || env.DAILY_DIGEST_FROM || "hello@eplicant.com");
  const payload = { to, subject, body: html, type: "html",
    ...(text ? { text } : {}),
    // Plunk's reply-to field is `reply` (docs.mailplunk.com /v1/send).
    ...(replyTo ? { reply: replyTo } : {}),
    ...(typeof subscribed === "boolean" ? { subscribed } : {}) };
  const post = (body) => fetchImpl(`${apiUrl}/v1/send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let res = await post({ ...payload, from });
  if (!res.ok && res.status >= 400 && res.status < 500) {
    // Live pitch sends failed repeatedly (2026-12-29) while newsletter
    // contacts sync worked: an unverified PLUNK_FROM_EMAIL / default
    // sender is rejected by Plunk even with a valid key (verified
    // campaign sender is hello@eplicant.com, now the default). Retry once
    // without `from` so Plunk uses the project's verified default
    // sender instead of losing the email.
    const retry = await post(payload);
    if (retry.ok) return { configured: true, sent: true, retriedWithoutFrom: true };
    res = retry;
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    const err = new Error(`Plunk send failed (${res.status})`);
    err.status = res.status;
    err.detail = String(detail).slice(0, 300);
    throw err;
  }
  return { configured: true, sent: true };
}
