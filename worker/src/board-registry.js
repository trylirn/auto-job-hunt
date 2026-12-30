// ATS board registry: curated boards (tier A, 2h) + Common-Crawl-discovered
// boards (tier B, 12h; tier C 48h when a board yields no remote jobs,
// so fetch capacity concentrates on boards that actually publish remote).
// Seeded into D1 ats_boards (migration 0013) from bundled lists; each fetch
// slice claims due boards in rotation, so thousands of boards are covered
// over hours without fetching everything every run. Per-host concurrency
// and failure backoff keep vendor load polite.
import {
  GREENHOUSE_COMPANIES, LEVER_COMPANIES, ASHBY_COMPANIES, BREEZY_COMPANIES,
} from "./ats-companies.js";
import { DISCOVERED_BOARDS } from "./ats-boards.generated.js";

export const ALL_BOARDS = [
  ...GREENHOUSE_COMPANIES.map((c) => ({ source: "greenhouse", slug: c.slug, name: c.name, tier: "A", interval: 120, via: "curated" })),
  ...LEVER_COMPANIES.map((c) => ({ source: "lever", slug: c.slug, name: c.name, tier: "A", interval: 120, via: "curated" })),
  ...ASHBY_COMPANIES.map((c) => ({ source: "ashby", slug: c.slug, name: c.name, tier: "A", interval: 120, via: "curated" })),
  ...BREEZY_COMPANIES.map((c) => ({ source: "breezy", slug: c.slug, name: c.name, tier: "A", interval: 120, via: "curated" })),
  ...DISCOVERED_BOARDS.map((b) => ({ ...b, tier: "B", interval: 720, via: "common-crawl" })),
];

export function boardId(b) { return `${b.source}:${String(b.slug).toLowerCase()}`; }

function staggerMinutes(id, interval) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % interval;
}

/** Seed registry from bundled lists if rows are missing. Idempotent.
 * Cost (2026-12-29 audit): on a discovery day the old code attempted an
 * INSERT OR IGNORE for every one of ~85k boards to add a few thousand.
 * Reads are ~1000x cheaper than writes on D1, so load existing ids once
 * and insert only the missing boards. */
export async function seedRegistry(db) {
  const row = await db.prepare("SELECT COUNT(*) AS n FROM ats_boards").first().catch(() => null);
  if (!row) return { seeded: 0, total: 0, missingTable: true };
  if (row.n >= ALL_BOARDS.length) return { seeded: 0, total: row.n };
  const { results: existing } = await db.prepare("SELECT id FROM ats_boards").all();
  const have = new Set(existing.map((r) => r.id));
  const missing = ALL_BOARDS.filter((b) => !have.has(boardId(b)));
  const now = Date.now();
  let seeded = 0;
  for (let i = 0; i < missing.length; i += 200) {
    const chunk = missing.slice(i, i + 200);
    const stmts = chunk.map((b) => {
      const id = boardId(b);
      // First fetch staggers over 3h (not the full 12h interval) so a
      // newly discovered batch ingests the same day; capacity is
      // 16 slices x 150 boards/hour and claim order puts never-fetched
      // boards first.
      const due = new Date(now + (b.tier === "A" ? 0 : staggerMinutes(id, 180)) * 60000).toISOString();
      return db.prepare(
        `INSERT OR IGNORE INTO ats_boards
           (id, source, slug, company_name, host, tier, fetch_interval_minutes, next_fetch_at, discovered_via)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(id, b.source, String(b.slug).toLowerCase(), b.name, b.host || null, b.tier, b.interval, due, b.via);
    });
    const results = await db.batch(stmts);
    seeded += results.reduce((n, r) => n + (r?.meta?.changes ?? 0), 0);
  }
  return { seeded, total: ALL_BOARDS.length };
}

/**
 * Claim up to `limit` due boards. Claiming pushes next_fetch_at forward by
 * the board interval immediately, so overlapping runs cannot double-fetch;
 * recordBoardResult then applies success tiering or failure backoff.
 */
export async function claimDueBoards(db, limit = 120) {
  const nowIso = new Date().toISOString();
  const { results } = await db.prepare(
    `SELECT id, source, slug, company_name AS name, host, tier, fetch_interval_minutes,
            jobs_seen_last, consecutive_failures
     FROM ats_boards
     WHERE status = 'active' AND datetime(next_fetch_at) <= datetime(?)
     ORDER BY CASE tier WHEN 'A' THEN 0 WHEN 'B' THEN 1 ELSE 2 END,
              CASE WHEN last_success_at IS NULL THEN 0 ELSE 1 END,
              next_fetch_at ASC
     LIMIT ?`
  ).bind(nowIso, limit).all();
  if (results.length) {
    const stmts = results.map((b) => db.prepare(
      `UPDATE ats_boards SET last_attempt_at = ?,
         next_fetch_at = datetime(?, '+' || fetch_interval_minutes || ' minutes'),
         updated_at = ?
       WHERE id = ?`
    ).bind(nowIso, nowIso, nowIso, b.id));
    await db.batch(stmts);
  }
  return results;
}

/**
 * Board-result UPDATE as a statement, so a slice can batch 150 results
 * into a few db.batch() calls instead of 150 individual D1 round trips
 * (2026-12-29 cost audit). Failure backoff uses the consecutive_failures
 * claimed with the board; no per-failure SELECT.
 */
export function boardResultStatement(db, board, { ok, status = null, error = null, seen = 0, remote = 0, inserted = 0 }) {
  const nowIso = new Date().toISOString();
  if (ok) {
    // Discovered boards with no remote yield drop to tier C (48h);
    // boards that start yielding remote jobs return to B (12h).
    const tier = board.tier === "A" ? "A" : remote > 0 ? "B" : "C";
    const interval = tier === "A" ? 120 : tier === "B" ? 720 : 2880;
    return db.prepare(
      `UPDATE ats_boards SET last_success_at = ?, last_http_status = ?, last_error = NULL,
         consecutive_failures = 0, jobs_seen_last = ?, remote_jobs_last = ?, inserted_last = ?,
         tier = ?, fetch_interval_minutes = ?, updated_at = ?
       WHERE id = ?
        -- Cost audit 2026-12-30: skip the write when nothing material
        -- changed (same tier/interval/counts, no failures to clear)
        -- and last_success is under 6 days old. Claim already pushed
        -- next_fetch_at, so scheduling is unaffected.
        AND (tier IS NOT ? OR fetch_interval_minutes IS NOT ?
             OR jobs_seen_last IS NOT ? OR remote_jobs_last IS NOT ?
             OR consecutive_failures <> 0 OR last_error IS NOT NULL
             OR last_success_at IS NULL
             OR datetime(last_success_at) < datetime(?, '-6 days'))`
    ).bind(nowIso, status, seen, remote, inserted, tier, interval, nowIso, board.id,
           tier, interval, seen, remote, nowIso);
  }
  // Exponential-ish backoff; 404/410 boards eventually marked dead.
  const failures = (board.consecutive_failures ?? 0) + 1;
  const dead = (status === 404 || status === 410) && failures >= 3;
  const backoffMin = status === 429 ? 360 : Math.min(1440, 60 * 2 ** Math.min(failures - 1, 4));
  return db.prepare(
    `UPDATE ats_boards SET last_http_status = ?, last_error = ?, consecutive_failures = ?,
       status = ?, next_fetch_at = datetime(?, '+' || ? || ' minutes'), updated_at = ?
     WHERE id = ?`
  ).bind(status, String(error || "").slice(0, 300), failures, dead ? "dead" : "active",
    nowIso, backoffMin, nowIso, board.id);
}

export async function recordBoardResult(db, board, result) {
  try {
    await boardResultStatement(db, board, result).run();
  } catch (e) {
    console.warn(`board registry update failed ${board.id}:`, e?.message || e);
  }
}

// --- Job identity: canonical URL + fingerprint for cross-source dedupe ---
const TRACKING_PARAMS = /^(utm_|gh_src|lever-source|ref|source|fbclid|gclid|mc_|pk_)/i;
export function canonicalUrl(raw) {
  try {
    const u = new URL(raw);
    u.protocol = "https:";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    if (u.hostname === "boards.greenhouse.io") u.hostname = "job-boards.greenhouse.io";
    u.hash = "";
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.test(key)) u.searchParams.delete(key);
    }
    u.searchParams.sort();
    u.pathname = u.pathname.replace(/\/(apply|application)\/?$/, "").replace(/\/+$/, "") || "/";
    return u.toString();
  } catch { return null; }
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function jobFingerprint(job) {
  const norm = (s) => String(s || "").toLowerCase().replace(/\(remote\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  return `${norm(job.company)}|${norm(job.title)}|${norm(job.location)}`;
}
