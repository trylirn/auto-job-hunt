// Deep-filter materialisation (2027-01-02): numeric/indexed columns so
// salary floor/sort, seniority and employment filters never scan job
// descriptions (or salary text) per request. Parsed once at insert /
// capped backfill; reads are index range/equality probes only.
//
// v3 (2027-01-02 live-test fixes): comprehensive employment variants
// (Contracting, Freelancer, Seasonal, 1099...), currency-safe salary
// parsing (MXN $ is not USD), salary_min index for the minimum-salary
// semantics, and a phased capped reparse of already-parsed rows so
// affected rows are corrected without a table scan: salary rows first
// via the salary_max index (MXN misparses ranked top), then unparsed
// rows via the salary_min index (NULLs first), then empty-employment
// rows via the employment index, then a created_at-cursor walk that
// only writes rows whose computed fields actually change. Cursors live
// in schema_state so chunks resume across isolates; every chunk is
// capped and sub-batched.
import { classifyLevel, parseUsdAmounts } from "./salary-benchmarks.js";

export const SENIORITIES = ["Entry / Junior", "Mid", "Senior", "Lead / Staff", "Director+"];
export const SALARY_FLOORS = [50000, 75000, 100000, 125000, 150000, 200000];
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Freelance", "Internship", "Volunteer"];

/** Normalise one ATS employment value. Specific engagement kinds win
 * over hours: "Full-time contractor" and "Part-time contract" are
 * Contract, "Contract-to-hire" is Contract. Hours-only values map to
 * Full/Part-time. "Remote"/"Hybrid" alone say nothing. */
export function normalizeEmployment(...values) {
  for (const value of values) {
    if (!value) continue;
    const s = String(value).toLowerCase()
      .replace(/[_/]+/g, " ").replace(/-/g, " ")
      .replace(/\b(remote|hybrid|on ?site|onsite)\b/g, " ")
      .replace(/\s+/g, " ").trim();
    if (!s) continue;
    const compact = s.replace(/ /g, "");
    if (/\b(intern|internship|internships|co ?op|apprentice|apprenticeship|trainee)\b/.test(s)) return "Internship";
    if (/\b(volunteer|volunteering|voluntary)\b/.test(s)) return "Volunteer";
    if (/\bindependent contractor\b/.test(s)) return "Contract";
    if (/\b(freelance|freelancer|freelancing|self employed)\b/.test(s)) return "Freelance";
    if (/\b(contract|contractor|contracting|contract to hire|fixed term|temporary|temp|temp to perm|seasonal|interim|locum|per diem|1099|c2c|corp to corp|w2 contract|consultant|consulting)\b/.test(s)
      || /^(contract|contractor|temporary|temp|seasonal)$/.test(compact)) return "Contract";
    if (/\bpart ?time\b/.test(s) || compact === "parttime" || s === "pt" || /\bjob ?share\b/.test(s)) return "Part-time";
    if (/\bfull ?time\b/.test(s) || compact === "fulltime" || s === "ft"
      || /\b(permanent|regular)\b/.test(s)) return "Full-time";
  }
  return "";
}

/** {salary_min_usd, salary_max_usd, seniority, employment_norm}; 0 = parsed, no USD annual figure. */
/** Cap a feed posted_at at first-seen time. Date-only feeds (Zoho,
 * Workday...) publish "2027-01-02" which parses to midnight UTC: a job
 * first seen 19:00 UTC on 1 Jan then sorts/displays as posted 00:00 on
 * 2 Jan ("12 hours ago" at noon, ahead of real 21:24 postings ingested
 * that morning — Isaac, 2027-01-02). Future-dated and same-day
 * midnight posted_at become the first-seen instant; older dates keep
 * their stated day. */
export function capPostedAt(postedAt, nowIso) {
  if (!postedAt) return null;
  if (postedAt > nowIso) return nowIso;
  if (postedAt.slice(11) === "00:00:00.000Z" && postedAt.slice(0, 10) === nowIso.slice(0, 10))
    return nowIso;
  return postedAt;
}

export function jobFilterFields(job = {}) {
  const amounts = job.salary ? parseUsdAmounts(String(job.salary)) : [];
  return {
    salary_min_usd: amounts.length ? Math.round(Math.min(...amounts)) : 0,
    salary_max_usd: amounts.length ? Math.round(Math.max(...amounts)) : 0,
    seniority: classifyLevel(job.title || ""),
    employment_norm: normalizeEmployment(job.employment_type, job.job_type),
  };
}

const INDEX_SQL = [
  "CREATE INDEX IF NOT EXISTS jobs_salary_max_live ON jobs (salary_max_usd DESC, posted_at DESC) WHERE archived_at IS NULL",
  "CREATE INDEX IF NOT EXISTS jobs_salary_min_live ON jobs (salary_min_usd DESC, posted_at DESC) WHERE archived_at IS NULL",
  "CREATE INDEX IF NOT EXISTS jobs_seniority_live ON jobs (seniority, posted_at DESC) WHERE archived_at IS NULL",
  "CREATE INDEX IF NOT EXISTS jobs_employment_live ON jobs (employment_norm, posted_at DESC) WHERE archived_at IS NULL",
  "CREATE INDEX IF NOT EXISTS jobs_posted_live ON jobs (posted_at DESC) WHERE archived_at IS NULL",
];

let schemaReady = null;
/** Self-heal ONCE globally, not per isolate/request: 2027-01-02 billing
 * showed CREATE INDEX jobs_filter_unparsed 140 executions / 9.72M writes
 * (~$9.72/day) because every isolate re-ran ensure + the partial index
 * rewrote on every backfill update. DB marker rows gate it: a v2 marker
 * means only the v3 additions (salary_min index, agg_cache) run, once. */
export function ensureJobFilterSchema(db) {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    try {
      const state = async (key) => {
        try {
          return await db.prepare("SELECT value FROM schema_state WHERE key=?").bind(key).first();
        } catch { return null; }
      };
      if (await state("job_filters_v3")) return;
      const v2 = await state("job_filters_v2");
      if (!v2) {
        for (const c of ["salary_min_usd INTEGER", "salary_max_usd INTEGER", "seniority TEXT", "employment_norm TEXT"]) {
          try { await db.prepare(`ALTER TABLE jobs ADD COLUMN ${c}`).run(); } catch { /* exists */ }
        }
      }
      for (const sql of [
        ...(v2 ? [INDEX_SQL[1]] : INDEX_SQL),
        "DROP INDEX IF EXISTS jobs_filter_unparsed",
        "CREATE TABLE IF NOT EXISTS schema_state(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT)",
        "CREATE TABLE IF NOT EXISTS agg_cache(key TEXT PRIMARY KEY,payload TEXT,updated_at TEXT)",
        "INSERT OR IGNORE INTO schema_state(key,value,updated_at) VALUES('job_filters_v2','done',CURRENT_TIMESTAMP)",
        "INSERT OR IGNORE INTO schema_state(key,value,updated_at) VALUES('job_filters_v3','done',CURRENT_TIMESTAMP)",
      ]) { try { await db.prepare(sql).run(); } catch { /* table absent in tests */ } }
    } catch { /* never block reads on schema self-heal */ }
  })();
  return schemaReady;
}

async function getState(db, key) {
  try {
    const row = await db.prepare("SELECT value FROM schema_state WHERE key=?").bind(key).first();
    return row?.value ?? null;
  } catch { return null; }
}
async function setState(db, key, value) {
  try {
    await db.prepare(
      "INSERT INTO schema_state(key,value,updated_at) VALUES(?,?,CURRENT_TIMESTAMP) " +
      "ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=CURRENT_TIMESTAMP"
    ).bind(key, value).run();
  } catch { /* cursor persistence is best-effort; chunk is idempotent */ }
}

const ROW_COLS = "id,title,salary,job_type,employment_type,salary_min_usd,salary_max_usd,seniority,employment_norm,created_at,posted_at";

/** Write computed fields for rows that differ (or are unparsed),
 * sub-batched at 50 statements. Returns rows written. */
async function writeChanged(db, rows, subBatch) {
  const changed = [];
  for (const r of rows) {
    const f = jobFilterFields(r);
    if (r.salary_min_usd === f.salary_min_usd && r.salary_max_usd === f.salary_max_usd &&
        r.seniority === f.seniority && (r.employment_norm ?? "") === f.employment_norm) continue;
    changed.push([f, r.id]);
  }
  let written = 0, errors = 0;
  for (let j = 0; j < changed.length; j += subBatch) {
    const stmts = changed.slice(j, j + subBatch).map(([f, id]) =>
      db.prepare("UPDATE jobs SET salary_min_usd=?,salary_max_usd=?,seniority=?,employment_norm=? WHERE id=?")
        .bind(f.salary_min_usd, f.salary_max_usd, f.seniority, f.employment_norm, id));
    try { await db.batch(stmts); written += stmts.length; }
    catch { errors += stmts.length; }
  }
  return { written, errors };
}

/** One capped chunk of the phased v3 reparse/backfill. Phase order:
 * 1. salary_max_usd>0 rows, highest first (currency misparses ranked
 *    top in salary sort; corrected before anything else matters).
 * 2. unparsed rows (salary_min_usd IS NULL, NULLs first in the index).
 * 3. typed employment_norm='' rows (missed Contract/Freelance
 *    variants; untyped rows are correctly '').
 * 4. created_at-cursor walk over typed rows (precedence changes);
 *    diff-only writes.
 * Each phase persists its cursor; a phase with a short chunk is done. */
async function maintainChunk(db, batch, subBatch) {
  // Phase 0: cap date-only/future posted_at at first-seen (created_at)
  // for rows inserted before capPostedAt existed. Capped UPDATE via
  // id IN (SELECT ... LIMIT); marker when a chunk changes nothing.
  if (!(await getState(db, "posted_cap_done"))) {
    const res = await db.prepare(
      `UPDATE jobs SET posted_at=created_at WHERE id IN (
         SELECT id FROM jobs WHERE archived_at IS NULL AND posted_at IS NOT NULL
         AND created_at IS NOT NULL AND (posted_at>created_at
           OR (substr(posted_at,12)='00:00:00.000Z'
               AND substr(posted_at,1,10)=substr(created_at,1,10)
               AND posted_at<created_at))
         LIMIT ?)`)
      .bind(Math.max(batch, 1000)).run().catch(() => null);
    const changed = res?.meta?.changes ?? 0;
    if (!changed) await setState(db, "posted_cap_done", "done");
    return { written: changed, errors: res ? 0 : 1, phase: "posted-cap", complete: false };
  }
  // Phase 1: salary reparse.
  if (!(await getState(db, "jf_v3_salary_done"))) {
    const cursor = await getState(db, "jf_v3_salary_cursor");
    const [cMax, cId] = cursor ? cursor.split("\n") : [null, null];
    const { results } = cMax != null
      ? await db.prepare(
          `SELECT ${ROW_COLS} FROM jobs WHERE salary_max_usd>0 AND archived_at IS NULL
           AND (salary_max_usd<? OR (salary_max_usd=? AND id<?))
           ORDER BY salary_max_usd DESC,id DESC LIMIT ?`
        ).bind(+cMax, +cMax, cId, batch).all()
      : await db.prepare(
          `SELECT ${ROW_COLS} FROM jobs WHERE salary_max_usd>0 AND archived_at IS NULL
           ORDER BY salary_max_usd DESC,id DESC LIMIT ?`
        ).bind(batch).all();
    const rows = results || [];
    const res = await writeChanged(db, rows, subBatch);
    if (rows.length < batch) await setState(db, "jf_v3_salary_done", "done");
    else await setState(db, "jf_v3_salary_cursor", `${rows.at(-1).salary_max_usd}\n${rows.at(-1).id}`);
    return { ...res, phase: "salary", complete: false };
  }
  // Phase 2: unparsed rows.
  const { results: unparsed } = await db.prepare(
    `SELECT ${ROW_COLS} FROM jobs WHERE salary_min_usd IS NULL AND archived_at IS NULL LIMIT ?`
  ).bind(batch).all();
  if (unparsed?.length) {
    const res = await writeChanged(db, unparsed, subBatch);
    return { ...res, phase: "unparsed", complete: false };
  }
  // Phase 3: empty-employment reparse.
  if (!(await getState(db, "jf_v3_employment_done"))) {
    const cursor = await getState(db, "jf_v3_employment_cursor");
    const [cPosted, cId] = cursor ? cursor.split("\n") : [null, null];
    const { results } = cPosted != null
      ? await db.prepare(
          `SELECT ${ROW_COLS} FROM jobs WHERE employment_norm='' AND archived_at IS NULL
           AND (job_type IS NOT NULL OR employment_type IS NOT NULL)
           AND (posted_at<? OR (posted_at=? AND id<?))
           ORDER BY posted_at DESC,id DESC LIMIT ?`
        ).bind(cPosted, cPosted, cId, batch).all()
      : await db.prepare(
          `SELECT ${ROW_COLS} FROM jobs WHERE employment_norm='' AND archived_at IS NULL
           AND (job_type IS NOT NULL OR employment_type IS NOT NULL)
           ORDER BY posted_at DESC,id DESC LIMIT ?`
        ).bind(batch).all();
    const rows = results || [];
    const res = await writeChanged(db, rows, subBatch);
    if (rows.length < batch) await setState(db, "jf_v3_employment_done", "done");
    else await setState(db, "jf_v3_employment_cursor", `${rows.at(-1).posted_at}\n${rows.at(-1).id}`);
    return { ...res, phase: "employment", complete: false };
  }
  // Phase 4: full walk, diff-only.
  if (!(await getState(db, "jf_v3_walk_done"))) {
    const cursor = await getState(db, "jf_v3_walk_cursor");
    const [cCreated, cId] = cursor ? cursor.split("\n") : [null, null];
    const { results } = cCreated != null
      ? await db.prepare(
          `SELECT ${ROW_COLS} FROM jobs
           WHERE employment_norm<>'' AND employment_norm IS NOT NULL
           AND (created_at<? OR (created_at=? AND id<?))
           ORDER BY created_at DESC,id DESC LIMIT ?`
        ).bind(cCreated, cCreated, cId, batch).all()
      : await db.prepare(
          `SELECT ${ROW_COLS} FROM jobs WHERE employment_norm<>'' AND employment_norm IS NOT NULL ORDER BY created_at DESC,id DESC LIMIT ?`
        ).bind(batch).all();
    const rows = results || [];
    const res = await writeChanged(db, rows, subBatch);
    if (rows.length < batch) await setState(db, "jf_v3_walk_done", "done");
    else await setState(db, "jf_v3_walk_cursor", `${rows.at(-1).created_at}\n${rows.at(-1).id}`);
    return { ...res, phase: "walk", complete: rows.length < batch };
  }
  return { written: 0, errors: 0, phase: "done", complete: true };
}

/** Capped backfill/reparse: up to maxBatches chunks of `batch` rows.
 * Worker cron runs batch=1000,maxBatches=20; API requests run one
 * small chunk in the background (see maybeMaintainJobFilters). */
export async function maintainJobFilters(db, { batch = 500, maxBatches = 1, subBatch = 50 } = {}) {
  await ensureJobFilterSchema(db);
  let written = 0, errors = 0, complete = false, phase = null;
  for (let i = 0; i < maxBatches; i++) {
    const res = await maintainChunk(db, batch, subBatch);
    written += res.written; errors += res.errors; phase = res.phase;
    complete = res.complete;
    if (complete || (errors && written === 0)) break;
  }
  return { written, errors, complete, phase };
}

let trigger = null;
let lastCompleteAt = 0;
/** In-isolate capped trigger. No DB lock: chunks are idempotent and
 * cursor-persisted, so concurrent isolates only duplicate a little
 * work. Normal requests fire-and-forget via waitUntil; deep-filter
 * requests may await it with a short timeout (awaitJobFilterBackfill)
 * so a slow chunk never blocks the response into the snapshot
 * fallback. After completion, recheck at most every 6h per isolate
 * for rows inserted by a not-yet-redeployed worker. */
export function maybeMaintainJobFilters(db) {
  if (trigger) return trigger;
  if (Date.now() - lastCompleteAt < 6 * 60 * 60 * 1000)
    return Promise.resolve({ skipped: true, written: 0, complete: true });
  trigger = maintainJobFilters(db, { batch: 250, maxBatches: 1 })
    .then((res) => { if (res.complete) lastCompleteAt = Date.now(); return res; })
    .catch(() => ({ skipped: true, written: 0, complete: false }))
    .finally(() => { trigger = null; });
  return trigger;
}

/** Await the backfill chunk for at most `ms`; the chunk keeps running
 * in the background (registered via waitUntil by the caller) past the
 * timeout instead of holding the deep-filter response hostage. */
export async function awaitJobFilterBackfill(db, ms = 800) {
  const work = maybeMaintainJobFilters(db);
  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(resolve, ms); });
  await Promise.race([work.catch(() => {}), timeout]);
  clearTimeout(timer);
  return work;
}
