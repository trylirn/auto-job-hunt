// Job lifecycle (Isaac, 2026-12-24; retention raised to 20 days): a job
// the employer removes from their source board is marked CLOSED
// immediately (archived_at + closed_at set, so it leaves every live
// list/count/sitemap; its page stays accessible for 20 days with a
// clear Closed tag/banner, noindex, apply replaced by similar live
// jobs), then returns 410 and cleanup deletes the row.
// Nothing is hard-deleted while live or on the day it closes: cleanup
// only removes rows closed at least CLOSED_RETENTION_DAYS ago. If a
// closed job reappears on its board within the window, the fetch
// refresh un-archives it and clears closed_at.

export const CLOSED_RETENTION_DAYS = 20;

const closedColumnReady = new WeakMap();
/** Self-heal the closed_at column (migration 0019) so deploy order is safe.
 * Memoized per isolate (2026-12-29 cost audit): DDL per slice is waste. */
export function ensureClosedColumn(db) {
  if (!closedColumnReady.has(db)) {
    closedColumnReady.set(db, (async () => {
      try { await db.prepare("ALTER TABLE jobs ADD COLUMN closed_at TEXT").run(); }
      catch { /* already exists */ }
      await db.prepare(
        "CREATE INDEX IF NOT EXISTS jobs_closed_at ON jobs (archived_at, closed_at)"
      ).run();
    })().catch((e) => { closedColumnReady.delete(db); throw e; }));
  }
  return closedColumnReady.get(db);
}

/**
 * Rows archived before closed_at existed count as closed when they
 * were archived, so they enter the same 20-day retention instead of
 * living forever. Pending paid submissions are exempt: they sit
 * archived_at-set while awaiting payment and are not closed jobs.
 */
export async function backfillClosedAt(db) {
  await ensureClosedColumn(db);
  const r = await db.prepare(
    `UPDATE jobs SET closed_at = archived_at
     WHERE closed_at IS NULL AND archived_at IS NOT NULL
       AND (payment_status IS NULL OR payment_status <> 'pending')`
  ).run();
  return r?.meta?.changes ?? 0;
}

/**
 * Guard against a truncated/empty board response wiping a board's
 * listings: if this fetch saw nothing (or <20% of the previous fetch,
 * for boards that had 20+ jobs) while live rows exist, skip closing
 * this run. recordBoardResult still stores the low count, so if the
 * next fetch confirms it, the absent jobs close then — a one-interval
 * delay instead of a false mass-close.
 */
export function removalCloseSkipReason({ seenCount, previousSeenCount, liveCount }) {
  if (!liveCount) return null;
  if (seenCount === 0 && previousSeenCount !== 0) return "empty fetch, unconfirmed";
  if (previousSeenCount >= 20 && seenCount < previousSeenCount * 0.2) {
    return "fetch count dropped >80%, unconfirmed";
  }
  return null;
}

/**
 * Mark this board's live jobs that were absent from a successful
 * board fetch as closed. seenExternalIds must come from the raw
 * fetched list (before remote/publishable filtering), so a job still
 * on the board but filtered out here is not mistaken for removed.
 * Currently-featured rows are exempt.
 */
export async function markRemovedBoardJobsClosed(db, {
  boardId, seenExternalIds, seenCount, previousSeenCount = null,
  nowIso = new Date().toISOString(), immediate = true, absentCutoffIso = null,
}) {
  const { results: live } = await db.prepare(
    `SELECT id, slug, external_id, last_seen_at FROM jobs
     WHERE board_id = ? AND archived_at IS NULL AND external_id IS NOT NULL
       AND NOT (is_featured = 1 AND (featured_until IS NULL OR datetime(featured_until) >= datetime(?)))`
  ).bind(boardId, nowIso).all();
  const skip = removalCloseSkipReason({
    seenCount, previousSeenCount, liveCount: live.length,
  });
  if (skip) return { closed: 0, slugs: [], skipped: skip };
  const seen = new Set([...seenExternalIds].map(String));
  // Some adapters return a capped remote-only slice, not the full
  // board: a job pushed out of the slice is absent but may still be
  // open. For those (immediate=false) only close absent jobs not
  // seen since absentCutoffIso, so one truncated fetch cannot close
  // a live role; full-board sources close on first absence.
  const absent = live.filter((j) => !seen.has(String(j.external_id)) &&
    (immediate || !absentCutoffIso || !j.last_seen_at ||
     Date.parse(j.last_seen_at) < Date.parse(absentCutoffIso)));
  let closed = 0;
  for (let i = 0; i < absent.length; i += 50) {
    const chunk = absent.slice(i, i + 50);
    const ph = chunk.map(() => "?").join(",");
    const r = await db.prepare(
      `UPDATE jobs SET archived_at = ?, closed_at = ?, updated_at = ?
       WHERE archived_at IS NULL AND id IN (${ph})`
    ).bind(nowIso, nowIso, nowIso, ...chunk.map((j) => j.id)).run();
    closed += r?.meta?.changes ?? 0;
  }
  return { closed, slugs: absent.map((j) => j.slug || j.id), skipped: null };
}

/**
 * Delete jobs closed at least CLOSED_RETENTION_DAYS ago (the archive
 * step). Live jobs, recently-closed jobs, currently-featured rows and
 * pending paid submissions are never deleted here.
 */
export async function deleteClosedJobs(db, { nowIso = new Date().toISOString() } = {}) {
  await backfillClosedAt(db);
  const { results: candidates } = await db.prepare(
    `SELECT id, slug FROM jobs
     WHERE archived_at IS NOT NULL AND closed_at IS NOT NULL
       AND datetime(closed_at) < datetime(?, '-${CLOSED_RETENTION_DAYS} days')
       AND (payment_status IS NULL OR payment_status <> 'pending')
       AND NOT (is_featured = 1 AND (featured_until IS NULL OR datetime(featured_until) >= datetime(?)))`
  ).bind(nowIso, nowIso).all();
  let deleted = 0;
  const slugs = [];
  for (let i = 0; i < candidates.length; i += 50) {
    const chunk = candidates.slice(i, i + 50);
    const ph = chunk.map(() => "?").join(",");
    const ids = chunk.map((j) => j.id);
    // applications.job_id has no ON DELETE CASCADE; clear it first.
    try {
      await db.prepare(`DELETE FROM applications WHERE job_id IN (${ph})`).bind(...ids).run();
    } catch { /* applications table absent in some environments */ }
    const r = await db.prepare(
      `DELETE FROM jobs WHERE archived_at IS NOT NULL AND id IN (${ph})`
    ).bind(...ids).run();
    deleted += r?.meta?.changes ?? 0;
    slugs.push(...chunk.map((j) => j.slug || j.id));
  }
  return { deleted, slugs };
}
