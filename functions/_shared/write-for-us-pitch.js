// Guest-post pitch form (/write-for-us -> POST /api/write-for-us/pitch).
//
// Submission types (Isaac, 2026-12-29): "sponsored" (sponsored article /
// paid link placement — considered, disclosed, no pricing on the page, no
// guaranteed ranking) or "free" (free guest post — a quality reciprocal
// link back to Eplicant is expected, so reciprocal_link_url, the page
// where that link will appear, is required and must be a valid http(s)
// URL; for sponsored it may be left blank).
//
// The pitch is emailed to the public Eplicant inbox via Plunk's
// transactional endpoint (same PLUNK_API_URL / PLUNK_SECRET_KEY the
// newsletter and daily digest already use; optional PLUNK_FROM_EMAIL
// sender). The submitter is the reply-to, so Isaac can just hit Reply.
// No pitch content is stored: D1 only holds a hashed-IP rate-limit log.
//
// Spam protection, in order: same-origin check, honeypot field (silent
// success), minimum fill time, per-IP / per-email rate limits in D1.
// Email HTML uses clickable anchors only — sample/website links are
// never printed as raw URLs in the HTML body.

import { normalizeEmail } from "./plunk-newsletter.js";
import { sendViaPlunk } from "./free-hooks.js";

export const PITCH_INBOX = "trylirn@gmail.com";
export const PITCH_CATEGORIES = [
  "Remote work in practice",
  "Hiring remote people",
  "The remote job search",
  "Distributed teams and culture",
  "Other",
];
export const PITCH_SUBMISSION_TYPES = [
  { value: "sponsored", label: "Sponsored article / paid link placement" },
  { value: "free", label: "Free guest post" },
];
export const PITCH_MIN_FILL_MS = 2500;
export const PITCH_IP_LIMIT_PER_HOUR = 5;
export const PITCH_EMAIL_LIMIT_PER_DAY = 5;

const clean = (v, max) =>
  String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const oneLine = (v, max) => clean(v, max).replace(/\s+/g, " ");

function cleanUrl(v) {
  const raw = clean(v, 500);
  if (!raw) return "";
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname.includes(".")) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * Validate + normalise one pitch submission. Returns
 * { pitch } or { errors: { field: message } }.
 */
export function validatePitch(input = {}) {
  const errors = {};
  const name = oneLine(input.name, 120);
  if (name.length < 2) errors.name = "Enter your name.";
  const email = normalizeEmail(input.email);
  if (!email) errors.email = "Enter a valid email address so we can reply.";
  const websiteOrCompany = oneLine(input.website_or_company, 200);
  const submissionTypeRaw = oneLine(input.submission_type, 80).toLowerCase();
  const submissionType = PITCH_SUBMISSION_TYPES.find(
    (t) => t.value === submissionTypeRaw || t.label.toLowerCase() === submissionTypeRaw);
  if (!submissionType)
    errors.submission_type = "Choose a submission type: sponsored article / paid link placement, or free guest post.";
  // Free guest post: reciprocal link page required + valid http(s).
  // Sponsored: blank is fine; anything supplied is ignored.
  let reciprocalLinkUrl = "";
  if (submissionType?.value === "free") {
    const rawReciprocal = clean(input.reciprocal_link_url, 500);
    reciprocalLinkUrl = rawReciprocal ? cleanUrl(rawReciprocal) : null;
    if (!reciprocalLinkUrl) {
      reciprocalLinkUrl = "";
      errors.reciprocal_link_url =
        "For a free guest post, give the reciprocal link URL: the page on your site where you will link back to Eplicant (a valid http or https address).";
    }
  }
  const category = oneLine(input.category, 80);
  if (!PITCH_CATEGORIES.includes(category)) errors.category = "Choose a topic category.";
  const title = oneLine(input.title, 200);
  if (title.length < 8) errors.title = "Give your proposed title (at least 8 characters).";
  const pitchText = clean(input.pitch, 6000);
  if (pitchText.length < 80)
    errors.pitch = "Tell us what the article will teach and outline its main sections (at least 80 characters).";
  const bio = clean(input.bio, 3000);
  if (bio.length < 40)
    errors.bio = "Tell us why you are qualified to write this (at least 40 characters).";
  const sampleLinks = [];
  for (const line of String(input.sample_links ?? "").split(/[\n,]+/)) {
    if (!line.trim()) continue;
    const url = cleanUrl(line);
    if (!url) { errors.sample_links = "Sample links must be valid web addresses, one per line."; break; }
    if (sampleLinks.length < 5) sampleLinks.push(url);
  }
  const agreed = input.agree === true || input.agree === "true" || input.agree === "on" || input.agree === "yes";
  if (!agreed)
    errors.agree = "Please confirm the article would be original and unpublished, sponsored pieces are disclosed, and free guest posts include a quality reciprocal link back to Eplicant.";
  if (Object.keys(errors).length) return { errors };
  return {
    pitch: {
      name, email, websiteOrCompany,
      submissionType: submissionType.value, submissionTypeLabel: submissionType.label,
      reciprocalLinkUrl,
      category, title, pitch: pitchText, bio, sampleLinks,
    },
  };
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const paras = (s) => esc(s).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("\n");

/** Formatted pitch email. HTML anchors only; the text part carries the
 * addresses themselves because plain text has no anchors. */
export function buildPitchEmail(pitch) {
  const typeLabel = pitch.submissionTypeLabel ||
    PITCH_SUBMISSION_TYPES.find((t) => t.value === pitch.submissionType)?.label || "Free guest post";
  const reciprocal = pitch.reciprocalLinkUrl ? cleanUrl(pitch.reciprocalLinkUrl) : null;
  const reciprocalHtml = reciprocal
    ? `<a href="${esc(reciprocal)}">Reciprocal link page</a>`
    : "— (not required for sponsored)";
  const subject = `Write-for-us pitch (${typeLabel}): ${pitch.title}`.slice(0, 200);
  const website = pitch.websiteOrCompany
    ? cleanUrl(pitch.websiteOrCompany)
    : null;
  const websiteHtml = !pitch.websiteOrCompany
    ? "—"
    : website
      ? `<a href="${esc(website)}">${esc(pitch.websiteOrCompany.replace(/^https?:\/\//i, ""))}</a>`
      : esc(pitch.websiteOrCompany);
  const samplesHtml = pitch.sampleLinks.length
    ? `<ul>${pitch.sampleLinks.map((u, i) =>
        `<li><a href="${esc(u)}">Writing sample ${i + 1}</a></li>`).join("")}</ul>`
    : "<p>None supplied (first-time writer or none yet).</p>";
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#111;line-height:1.55">
<h2 style="margin:0 0 4px">New write-for-us pitch — ${esc(typeLabel)}</h2>
<p style="margin:0 0 16px;color:#555">Sent from the Eplicant write-for-us form. Reply to this email to answer ${esc(pitch.name)} directly.</p>
<table cellpadding="4" cellspacing="0" style="border-collapse:collapse">
<tr><td><strong>Name</strong></td><td>${esc(pitch.name)}</td></tr>
<tr><td><strong>Email</strong></td><td><a href="mailto:${esc(pitch.email)}">${esc(pitch.email)}</a></td></tr>
<tr><td><strong>Website / company</strong></td><td>${websiteHtml}</td></tr>
<tr><td><strong>Submission type</strong></td><td>${esc(typeLabel)}</td></tr>
<tr><td><strong>Reciprocal link</strong></td><td>${reciprocalHtml}</td></tr>
<tr><td><strong>Topic category</strong></td><td>${esc(pitch.category)}</td></tr>
<tr><td><strong>Proposed title</strong></td><td>${esc(pitch.title)}</td></tr>
</table>
<h3>Pitch and outline</h3>
${paras(pitch.pitch)}
<h3>Why they are qualified / short bio</h3>
${paras(pitch.bio)}
<h3>Writing samples</h3>
${samplesHtml}
<p style="color:#555;font-size:13px">The submitter confirmed the article would be original and unpublished; sponsored pieces are disclosed to readers, and free guest posts include a quality reciprocal link back to Eplicant. <a href="https://eplicant.com/write-for-us">Write-for-us guidelines</a></p>
</div>`;
  const text = [
    `New write-for-us pitch — ${typeLabel} (Eplicant write-for-us form)`,
    "",
    `Name: ${pitch.name}`,
    `Email: ${pitch.email}`,
    `Website / company: ${pitch.websiteOrCompany || "—"}`,
    `Submission type: ${typeLabel}`,
    `Reciprocal link URL: ${reciprocal || "— (not required for sponsored)"}`,
    `Topic category: ${pitch.category}`,
    `Proposed title: ${pitch.title}`,
    "",
    "Pitch and outline:",
    pitch.pitch,
    "",
    "Why they are qualified / short bio:",
    pitch.bio,
    "",
    "Writing samples:",
    ...(pitch.sampleLinks.length ? pitch.sampleLinks.map((u) => `- ${u}`) : ["- None supplied"]),
    "",
    "Confirmed: original and unpublished; sponsored disclosed, free guest post includes a quality reciprocal link back to Eplicant.",
  ].join("\n");
  return { subject, html, text };
}

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** D1 rate limit. Returns true when the pitch may proceed. Fails open
 * (honeypot + timing still apply) if D1 is unavailable, so a database
 * hiccup never silently eats a real pitch. */
export async function pitchRateLimitOk(env, { ip, email, now }) {
  if (!env?.DB) return true;
  try {
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS guest_pitch_attempts(
        id INTEGER PRIMARY KEY AUTOINCREMENT, ip_hash TEXT NOT NULL,
        email TEXT NOT NULL, created_at INTEGER NOT NULL)`,
    ).run();
    const ipHash = await sha256Hex(`eplicant-pitch:${ip || "unknown"}`);
    const ipCount = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM guest_pitch_attempts WHERE ip_hash=? AND created_at>?",
    ).bind(ipHash, now - 60 * 60 * 1000).first();
    const emailCount = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM guest_pitch_attempts WHERE email=? AND created_at>?",
    ).bind(email, now - 24 * 60 * 60 * 1000).first();
    if ((ipCount?.n ?? 0) >= PITCH_IP_LIMIT_PER_HOUR ||
        (emailCount?.n ?? 0) >= PITCH_EMAIL_LIMIT_PER_DAY) return false;
    await env.DB.prepare(
      "INSERT INTO guest_pitch_attempts(ip_hash,email,created_at) VALUES(?,?,?)",
    ).bind(ipHash, email, now).run();
    await env.DB.prepare("DELETE FROM guest_pitch_attempts WHERE created_at<?")
      .bind(now - 7 * 24 * 60 * 60 * 1000).run().catch(() => {});
    return true;
  } catch {
    return true;
  }
}

/** D1 pitch inbox fallback: full pitch JSON, only used when Plunk
 * delivery fails, so a provider/config fault never eats a pitch. */
export async function storePitchInbox(env, pitch, subject, now) {
  if (!env?.DB) return false;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS guest_pitch_inbox(
      id INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT NOT NULL,
      email TEXT NOT NULL, pitch_json TEXT NOT NULL,
      created_at INTEGER NOT NULL, emailed INTEGER NOT NULL DEFAULT 0)`,
  ).run();
  await env.DB.prepare(
    "INSERT INTO guest_pitch_inbox(subject,email,pitch_json,created_at) VALUES(?,?,?,?)",
  ).bind(subject, pitch.email, JSON.stringify(pitch), now).run();
  return true;
}

const json = (data, status) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
});

/**
 * POST /api/write-for-us/pitch handler. Accepts JSON (React form) and
 * form-encoded posts (server-rendered form, no JS needed); the latter
 * redirects back to /write-for-us?submitted=1 on success.
 */
export async function handlePitchRequest(request, env, { fetchImpl = fetch, now = Date.now() } = {}) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  if (origin) {
    let originHost = null;
    try { originHost = new URL(origin).host; } catch { /* treated as bad below */ }
    if (originHost !== url.host)
      return json({ ok: false, error: "Bad origin." }, 403);
  }
  const contentType = request.headers.get("Content-Type") || "";
  const isForm = contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");
  let input = {};
  try {
    if (isForm) input = Object.fromEntries(await request.formData());
    else input = await request.json();
  } catch {
    return json({ ok: false, error: "We could not read that submission. Please try again." }, 400);
  }
  if (!input || typeof input !== "object") input = {};

  const fail = (status, error, fields) => {
    if (isForm) {
      const back = new URL("/write-for-us", url.origin);
      back.searchParams.set("pitch_error", error);
      back.hash = "send-your-pitch";
      return Response.redirect(back.toString(), 303);
    }
    return json({ ok: false, error, ...(fields ? { fields } : {}) }, status);
  };

  // Honeypot: real visitors never see/fill this field. Pretend success.
  if (clean(input.company_website_confirm, 200)) {
    return isForm
      ? Response.redirect(new URL("/write-for-us?submitted=1", url.origin).toString(), 303)
      : json({ ok: true }, 201);
  }
  // Timing: a pitch filled in under the minimum is a bot (or a paste
  // script). Missing/future timestamps are treated the same way.
  const startedAt = Number(input.started_at);
  if (!Number.isFinite(startedAt) || startedAt > now + 60_000 || now - startedAt < PITCH_MIN_FILL_MS) {
    return fail(400, "That was submitted a little too quickly — please review your pitch and send it again.");
  }

  const { pitch, errors } = validatePitch(input);
  if (errors) return fail(400, "Please check the highlighted fields and try again.", errors);

  const ip = request.headers.get("cf-connecting-ip") ||
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  if (!(await pitchRateLimitOk(env, { ip, email: pitch.email, now }))) {
    return fail(429, "You have sent several pitches recently. Please wait a while before sending another.");
  }

  const { subject, html, text } = buildPitchEmail(pitch);
  let sent = { configured: false, sent: false };
  let sendError = null;
  try {
    sent = await sendViaPlunk(env, {
      to: PITCH_INBOX, subject, html, text, replyTo: pitch.email, subscribed: false,
    }, fetchImpl);
  } catch (err) {
    sendError = err;
    // Non-secret diagnostic for Cloudflare logs: status + Plunk error
    // body only, never the key or pitch contents.
    console.error("write-for-us pitch Plunk send failed",
      err?.status || "", String(err?.detail || err?.message || "").slice(0, 300));
  }
  if (!sent.sent) {
    // Never lose a pitch to an email-provider failure (live 2026-12-29:
    // repeated "could not send"): store it in the D1 pitch inbox and
    // accept it. Isaac reads it from D1 / the next successful email
    // run; the submitter gets an honest received confirmation.
    const stored = await storePitchInbox(env, pitch, subject, now).catch(() => false);
    if (!stored) {
      return fail(sendError ? 502 : 503, sendError
        ? "We could not send your pitch just now. Please try again in a few minutes."
        : "Pitch submissions are temporarily unavailable. Please try again later.");
    }
    if (isForm) {
      return Response.redirect(new URL("/write-for-us?submitted=1", url.origin).toString(), 303);
    }
    return json({ ok: true, stored: true }, 201);
  }
  if (isForm) {
    return Response.redirect(new URL("/write-for-us?submitted=1", url.origin).toString(), 303);
  }
  return json({ ok: true }, 201);
}
