// Deep-filter materialisation (2027-01-02): numeric/indexed columns so
// salary floor/sort, seniority and employment filters never scan job
// descriptions (or salary text) per request. Parsed once at insert /
// capped backfill; reads are index range/equality probes only.
import { classifyLevel, parseUsdAmounts } from "./salary-benchmarks.js";

export const SENIORITIES = ["Entry / Junior", "Mid", "Senior", "Lead / Staff", "Director+"];
export const SALARY_FLOORS = [50000, 75000, 100000, 125000, 150000, 200000];
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Freelance", "Internship", "Volunteer"];

export function normalizeEmployment(...values) {
  const s = values.filter(Boolean).join(" ").toLowerCase().replace(/[_-]+/g, " ");
  if (/\b(full ?time|permanent)\b/.test(s)) return "Full-time";
  if (/\bpart ?time\b/.test(s)) return "Part-time";
  if (/\b(contract|contractor|temporary|temp|fixed term)\b/.test(s)) return "Contract";
  if (/\bfreelance\b/.test(s)) return "Freelance";
  if (/\bintern(ship)?\b/.test(s)) return "Internship";
  if (/\bvolunteer\b/.test(s)) return "Volunteer";
  return "";
}

/** {salary_min_usd, salary_max_usd, seniority, employment_norm}; 0 = parsed, no USD annual figure. */
export function jobFilterFields(job = {}) {
  const amounts = job.salary ? parseUsdAmounts(String(job.salary)) : [];
  return {
    salary_min_usd: amounts.length ? Math.round(Math.min(...amounts)) : 0,
    salary_max_usd: amounts.length ? Math.round(Math.max(...amounts)) : 0,
    seniority: classifyLevel(job.title || ""),
    employment_norm: normalizeEmployment(job.employment_type, job.job_type),
  };
}

let schemaReady=null;
/** Self-heal ONCE globally, not per isolate/request: 2027-01-02 billing
 * showed CREATE INDEX jobs_filter_unparsed 140 executions / 9.72M writes
 * (~$9.72/day) because every isolate re-ran ensure + the partial index
 * rewrote on every backfill update. A DB marker row gates it; the
 * unparsed partial index is dropped (backfill scans newest-first via
 * jobs_created_at and is capped/throttled instead). */
export function ensureJobFilterSchema(db){
  if(schemaReady)return schemaReady;
  schemaReady=(async()=>{
    try{
      const marker=await db.prepare("SELECT value FROM schema_state WHERE key='job_filters_v2'").first().catch(()=>null);
      if(marker)return;
      for(const c of ["salary_min_usd INTEGER","salary_max_usd INTEGER","seniority TEXT","employment_norm TEXT"]){
        try{await db.prepare(`ALTER TABLE jobs ADD COLUMN ${c}`).run()}catch{/* exists */}
      }
      for(const sql of [
        "CREATE INDEX IF NOT EXISTS jobs_salary_max_live ON jobs (salary_max_usd DESC, posted_at DESC) WHERE archived_at IS NULL",
        "CREATE INDEX IF NOT EXISTS jobs_seniority_live ON jobs (seniority, posted_at DESC) WHERE archived_at IS NULL",
        "CREATE INDEX IF NOT EXISTS jobs_employment_live ON jobs (employment_norm, posted_at DESC) WHERE archived_at IS NULL",
        "CREATE INDEX IF NOT EXISTS jobs_posted_live ON jobs (posted_at DESC) WHERE archived_at IS NULL",
        "DROP INDEX IF EXISTS jobs_filter_unparsed",
        "CREATE TABLE IF NOT EXISTS schema_state(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT)",
        "INSERT OR IGNORE INTO schema_state(key,value,updated_at) VALUES('job_filters_v2','done',CURRENT_TIMESTAMP)",
      ]){try{await db.prepare(sql).run()}catch{/* table absent in tests */}}
    }catch{/* never block reads on schema self-heal */}
  })();
  return schemaReady;
}

/** Capped backfill: reads only title/salary/type of unparsed rows.
 * Salary-stated rows first (salary floor/sort work from the first chunk),
 * then newest general rows (level/type). Updates are sub-batched at 50
 * statements: the original single db.batch of 2,000 updates never landed
 * live (all deep filters returned 0), and its DB lock then blocked retries. */
export async function maintainJobFilters(db, { batch = 1000, maxBatches = 1, subBatch = 50 } = {}) {
  await ensureJobFilterSchema(db);
  let written = 0, errors = 0;
  for (let i = 0; i < maxBatches; i++) {
    const salaryQuota = Math.ceil(batch * 0.7);
    const { results: salaryRows } = await db.prepare(
      `SELECT id,title,salary,job_type,employment_type FROM jobs
       WHERE salary_min_usd IS NULL AND salary IS NOT NULL AND salary<>''
       ORDER BY created_at DESC LIMIT ?`
    ).bind(salaryQuota).all();
    const generalQuota = batch - (salaryRows?.length || 0);
    const { results: generalRows } = generalQuota > 0 ? await db.prepare(
      `SELECT id,title,salary,job_type,employment_type FROM jobs
       WHERE salary_min_usd IS NULL AND (salary IS NULL OR salary='')
       ORDER BY created_at DESC LIMIT ?`
    ).bind(generalQuota).all() : { results: [] };
    const rows = [...(salaryRows || []), ...(generalRows || [])];
    if (!rows.length) return { written, errors, complete: true };
    for (let j = 0; j < rows.length; j += subBatch) {
      const stmts = rows.slice(j, j + subBatch).map((r) => {
        const f = jobFilterFields(r);
        return db.prepare(
          "UPDATE jobs SET salary_min_usd=?,salary_max_usd=?,seniority=?,employment_norm=? WHERE id=? AND salary_min_usd IS NULL"
        ).bind(f.salary_min_usd, f.salary_max_usd, f.seniority, f.employment_norm, r.id);
      });
      try { await db.batch(stmts); written += stmts.length; }
      catch { errors += stmts.length; }
    }
    const exhausted = (salaryRows?.length || 0) < salaryQuota &&
      (generalRows?.length || 0) < generalQuota;
    if (exhausted) return { written, errors, complete: errors === 0 };
    if (errors && written === 0) return { written, errors, complete: false };
  }
  return { written, errors, complete: false };
}

let trigger = null;
let lastCompleteAt = 0;
/** In-isolate capped trigger. No DB lock: chunks are idempotent
 * (WHERE salary_min_usd IS NULL), so concurrent isolates only duplicate
 * a little work, never block each other for 30 minutes like the old lock.
 * Deep-filter requests await this so the first such request after deploy
 * populates a chunk before its query runs; other requests fire-and-forget
 * via waitUntil. After completion, recheck at most every 6h per isolate
 * for rows inserted by a not-yet-redeployed worker. */
export function maybeMaintainJobFilters(db) {
  if (trigger) return trigger;
  if (Date.now() - lastCompleteAt < 6 * 60 * 60 * 1000)
    return Promise.resolve({ skipped: true, written: 0, complete: true });
  trigger = maintainJobFilters(db, { batch: 1000, maxBatches: 1 })
    .then((res) => { if (res.complete) lastCompleteAt = Date.now(); return res; })
    .catch(() => ({ skipped: true, written: 0, complete: false }))
    .finally(() => { trigger = null; });
  return trigger;
}
