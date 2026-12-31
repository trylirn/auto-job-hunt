// Materialised primary-copy flag (2026-12-31, durable 503 fix).
//
// Legacy PRIMARY predicate was a correlated NOT EXISTS self-join evaluated
// for every candidate row of every hub/count/list scan (~55k index probes
// per scan). Under parallel ChatGPT-User fetches that saturated D1 and
// hub pages 503ed (14/96 at 16-parallel after the stale-if-error cache).
//
// jobs.is_primary = 1 for the oldest eligible copy of each company+title
// (eligible = live, unexpired, not hidden-source, not opportunity — the
// exact legacy "older" set). Featured copies stay visible via the OR in
// FLAG_PRIMARY_SQL, matching legacy semantics. New inserts default to 1
// (visible immediately); the cron worker demotes duplicates and promotes
// the next copy when a primary archives/expires, writing ONLY changed
// rows in throttled batches, so D1 rows written do not grow with table
// size and rows read per hub scan drop from ~55k probes to an index scan
// over primary rows only.
//
// Deploy-order safety: read paths probe for the column and keep using the
// legacy self-join until it exists (migration 0022 formalises it; the
// worker self-heals it like apply_variants). No read path ever writes.

export const LEGACY_PRIMARY_SQL = `((is_featured = 1 AND featured_until > CURRENT_TIMESTAMP) OR NOT EXISTS (
  SELECT 1 FROM jobs older
  WHERE older.company = jobs.company AND older.title = jobs.title
    AND (older.archived_at IS NULL AND (older.source IS NULL OR older.source NOT IN ('himalayas', 'seed'))
         AND (older.listing_type IS NULL OR older.listing_type <> 'opportunity'))
    AND (older.apply_before_date IS NULL OR older.apply_before_date >= date('now'))
    AND (older.created_at < jobs.created_at
         OR (older.created_at = jobs.created_at AND older.id < jobs.id))
))`;

export const FLAG_PRIMARY_SQL =
  "((is_featured = 1 AND featured_until > CURRENT_TIMESTAMP) OR is_primary = 1)";

// Resolver: probe once per isolate; if the column is missing, retry the
// probe after 5 minutes (worker self-heal may add it meanwhile).
export function createPrimarySqlResolver() {
  let sql = LEGACY_PRIMARY_SQL;
  let probe = null;
  let lastProbeAt = 0;
  return {
    get sql() { return sql; },
    get usingFlag() { return sql === FLAG_PRIMARY_SQL; },
    async ensure(db) {
      if (sql === FLAG_PRIMARY_SQL) return sql;
      if (!probe && Date.now() - lastProbeAt > 5 * 60 * 1000) {
        lastProbeAt = Date.now();
        probe = (async () => {
          try {
            // Switch only after a maintenance run COMPLETED the backfill:
            // column alone means duplicates still default to primary=1
            // and counts inflate (live 2026-12-31: 56,025 vs 55,043).
            const done = await db.prepare(
              "SELECT completed_at FROM primary_flag_state WHERE id = 1"
            ).first();
            if (done?.completed_at) {
              await db.prepare("SELECT is_primary FROM jobs LIMIT 1").first();
              sql = FLAG_PRIMARY_SQL;
            }
          } catch { /* column/state absent or D1 busy: stay on legacy */ }
          probe = null;
        })();
      }
      if (probe) await probe;
      return sql;
    },
  };
}

const ELIGIBLE_SQL =
  "archived_at IS NULL AND (source IS NULL OR source NOT IN ('himalayas','seed')) " +
  "AND (listing_type IS NULL OR listing_type <> 'opportunity') " +
  "AND (apply_before_date IS NULL OR apply_before_date >= date('now'))";

const RANKED_SQL = `SELECT id, is_primary, ROW_NUMBER() OVER (
    PARTITION BY company, title ORDER BY created_at ASC, id ASC) AS rn
  FROM jobs WHERE ${ELIGIBLE_SQL}`;

// Diff-only, batch-capped maintenance. Each statement writes at most
// `batch` rows and only rows whose flag actually changes.
export function primaryMaintenanceStatements(batch = 5000) {
  const n = Math.max(1, Math.min(20000, Math.floor(batch) || 5000));
  return [
    // Demote eligible duplicates (incl. fresh inserts defaulted to 1).
    `UPDATE jobs SET is_primary = 0 WHERE is_primary = 1 AND id IN (
       SELECT id FROM (${RANKED_SQL}) WHERE rn > 1 AND is_primary = 1 LIMIT ${n})`,
    // Promote the oldest eligible copy when the previous primary
    // archived/expired (or was demoted while ineligible).
    `UPDATE jobs SET is_primary = 1 WHERE is_primary = 0 AND id IN (
       SELECT id FROM (${RANKED_SQL}) WHERE rn = 1 AND is_primary = 0 LIMIT ${n})`,
  ];
}

export async function ensurePrimaryFlagSchema(db) {
  try {
    await db.prepare(
      "ALTER TABLE jobs ADD COLUMN is_primary INTEGER NOT NULL DEFAULT 1"
    ).run();
  } catch { /* duplicate column: already applied */ }
  try {
  await db.prepare(
    `CREATE INDEX IF NOT EXISTS jobs_primary_live
       ON jobs (is_primary, archived_at, listing_type, source,
                apply_before_date, is_featured DESC, posted_at DESC)
       INCLUDE (title, company, location, category, salary, slug,
                job_type, created_at, updated_at)`
  ).run();
  } catch { /* flag predicate alone still beats the self-join */ }
  // Cost-audit indexes (2026-12-31): Buffer platform/status lookups and
  // lower(company/title) dedupe joins. IF NOT EXISTS = no-op after first.
  for (const sql of [
    `CREATE INDEX IF NOT EXISTS job_social_posts_platform_status
       ON job_social_posts (platform, status, posted_at DESC)`,
    `CREATE INDEX IF NOT EXISTS job_social_posts_job_platform
       ON job_social_posts (job_id, platform, status)`,
    `CREATE INDEX IF NOT EXISTS jobs_lower_company_title
       ON jobs (lower(company), lower(title))`,
  ]) { try { await db.prepare(sql).run(); } catch { /* table absent in tests */ } }
}

// Worker-side maintenance: self-heal schema, then up to maxBatches
// diff-only batches. Returns rows written so cost is observable in logs.
export async function maintainPrimaryFlags(db, { batch = 5000, maxBatches = 4 } = {}) {
  await ensurePrimaryFlagSchema(db);
  let demoted = 0, promoted = 0;
  for (let i = 0; i < maxBatches; i++) {
    const [demoteSql, promoteSql] = primaryMaintenanceStatements(batch);
    const d = await db.prepare(demoteSql).run();
    const p = await db.prepare(promoteSql).run();
    const dc = d?.meta?.changes ?? 0, pc = p?.meta?.changes ?? 0;
    demoted += dc; promoted += pc;
    if (dc < batch && pc < batch) {
      return { demoted, promoted, written: demoted + promoted, complete: true };
    }
  }
  return { demoted, promoted, written: demoted + promoted, complete: false };
}

// Locked, throttled maintenance trigger for read paths: lets the flag
// activate from Pages traffic before the cron worker is redeployed,
// without every isolate racing the backfill. One winner per 6h runs
// diff-only batches; losers do two tiny indexed queries. A crashed run
// is reclaimable after 30 minutes.
export async function maybeMaintainPrimaryFlags(db) {
  await db.prepare(
    `CREATE TABLE IF NOT EXISTS primary_flag_state(
       id INTEGER PRIMARY KEY, started_at TEXT, completed_at TEXT)`
  ).run();
  const claim = await db.prepare(
    `INSERT INTO primary_flag_state(id, started_at) VALUES(1, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET started_at = CURRENT_TIMESTAMP
     WHERE (completed_at IS NULL OR completed_at < datetime('now','-6 hours'))
       AND (started_at IS NULL OR started_at < datetime('now','-30 minutes'))`
  ).run();
  if (!(claim?.meta?.changes > 0)) return { skipped: true, written: 0 };
  const res = await maintainPrimaryFlags(db, { batch: 5000, maxBatches: 20 });
  if (res.complete) {
    await db.prepare(
      "UPDATE primary_flag_state SET completed_at = CURRENT_TIMESTAMP WHERE id = 1"
    ).run();
  } else {
    // Release the lock so the next isolate continues the backfill now,
    // not after the 30-minute crash-reclaim window.
    await db.prepare(
      "UPDATE primary_flag_state SET started_at = NULL WHERE id = 1"
    ).run();
  }
  return { skipped: false, ...res };
}
