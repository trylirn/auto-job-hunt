// Daily new-jobs email for opt-in free accounts (Isaac 2026-12-29).
// Separate from the Tuesday weekly newsletter. Consent-first: only
// newsletter_subscribers.daily_digest=1 rows are mailed, each send is
// deduped per email per UTC date, unsubscribe token in every email.
// Sends via Plunk transactional API when PLUNK_API_URL/PLUNK_SECRET_KEY
// are set on the Worker; otherwise records queued_no_provider and
// sends nothing (no fake sends, no spam fallback).
import { buildDailyDigest, sendViaPlunk } from "../../functions/_shared/free-hooks.js";

export async function ensureDailyDigestSchema(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS newsletter_subscribers(
    email TEXT PRIMARY KEY,status TEXT NOT NULL DEFAULT 'subscribed',source TEXT,signup_page TEXT,
    consent_at TEXT,plunk_contact_id TEXT,plunk_sync_status TEXT NOT NULL DEFAULT 'pending',
    plunk_synced_at TEXT,unsubscribed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  for (const c of ["daily_digest INTEGER NOT NULL DEFAULT 0", "daily_consent_at TEXT", "daily_unsubscribe_token TEXT"]) {
    try { await db.prepare(`ALTER TABLE newsletter_subscribers ADD COLUMN ${c}`).run(); } catch { /* exists */ }
  }
  try { await db.prepare("ALTER TABLE daily_digest_sends ADD COLUMN error TEXT").run(); } catch {}
  await db.prepare(`CREATE TABLE IF NOT EXISTS daily_digest_sends(
    email TEXT NOT NULL,send_date TEXT NOT NULL,status TEXT NOT NULL,
    job_count INTEGER NOT NULL DEFAULT 0,error TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(email,send_date))`).run();
}

export async function runDailyDigest(env, { now = new Date(), fetchImpl = fetch, limit = 200 } = {}) {
  const db = env.DB;
  await ensureDailyDigestSchema(db);
  const sendDate = now.toISOString().slice(0, 10);
  const { results: jobs } = await db.prepare(
    `SELECT id,slug,title,company,location,salary,posted_at,created_at FROM jobs
     WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now'))
       AND (source IS NULL OR source NOT IN ('himalayas','seed'))
       AND (listing_type IS NULL OR listing_type<>'opportunity')
       AND COALESCE(posted_at,created_at) >= datetime('now','-1 day')
     ORDER BY COALESCE(posted_at,created_at) DESC LIMIT 10`).all();
  if (!jobs?.length) return { ok: true, sendDate, jobs: 0, sent: 0, queued: 0, skipped: 0, note: "no new jobs in last 24h" };
  const { results: subs } = await db.prepare(
    `SELECT email,daily_unsubscribe_token FROM newsletter_subscribers
     WHERE daily_digest=1 AND status='subscribed' ORDER BY email LIMIT ?`).bind(limit).all();
  let sent = 0, queued = 0, skipped = 0, failed = 0;
  for (const sub of subs || []) {
    const claim = await db.prepare(
      `INSERT OR IGNORE INTO daily_digest_sends(email,send_date,status,job_count) VALUES(?,?,'claimed',?)`)
      .bind(sub.email, sendDate, jobs.length).run();
    if (!claim.meta?.changes) {
      const retry = await db.prepare("UPDATE daily_digest_sends SET status='claimed',job_count=?,error=NULL WHERE email=? AND send_date=? AND status IN ('failed','queued_no_provider')")
        .bind(jobs.length, sub.email, sendDate).run();
      if (!retry.meta?.changes) { skipped++; continue; } // already sent today
    }
    const unsubscribeUrl = `https://eplicant.com/api/newsletter/daily/unsubscribe?email=${encodeURIComponent(sub.email)}&token=${encodeURIComponent(sub.daily_unsubscribe_token || "")}`;
    const msg = buildDailyDigest(jobs, { unsubscribeUrl, dateLabel: sendDate });
    try {
      const out = await sendViaPlunk(env, { to: sub.email, ...msg }, fetchImpl);
      const status = out.sent ? "sent" : "queued_no_provider";
      await db.prepare("UPDATE daily_digest_sends SET status=? WHERE email=? AND send_date=?")
        .bind(status, sub.email, sendDate).run();
      if (out.sent) sent++; else queued++;
    } catch (e) {
      failed++;
      const detail = `${e?.message || e}${e?.detail ? `: ${e.detail}` : ""}`.slice(0, 500);
      await db.prepare("UPDATE daily_digest_sends SET status='failed',error=? WHERE email=? AND send_date=?")
        .bind(detail, sub.email, sendDate).run().catch(() => {});
      console.error("daily digest send failed", detail);
    }
  }
  return { ok: true, sendDate, jobs: jobs.length, subscribers: (subs || []).length, sent, queued, skipped, failed };
}
