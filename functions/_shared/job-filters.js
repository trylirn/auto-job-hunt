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

export async function ensureJobFilterSchema(db) {
  for (const c of ["salary_min_usd INTEGER", "salary_max_usd INTEGER", "seniority TEXT", "employment_norm TEXT"]) {
    try { await db.prepare(`ALTER TABLE jobs ADD COLUMN ${c}`).run(); } catch { /* exists */ }
  }
  for (const sql of [
    "CREATE INDEX IF NOT EXISTS jobs_salary_max_live ON jobs (salary_max_usd DESC, posted_at DESC) WHERE archived_at IS NULL",
    "CREATE INDEX IF NOT EXISTS jobs_seniority_live ON jobs (seniority, posted_at DESC) WHERE archived_at IS NULL",
    "CREATE INDEX IF NOT EXISTS jobs_employment_live ON jobs (employment_norm, posted_at DESC) WHERE archived_at IS NULL",
    "CREATE INDEX IF NOT EXISTS jobs_posted_live ON jobs (posted_at DESC) WHERE archived_at IS NULL",
  ]) { try { await db.prepare(sql).run(); } catch { /* table absent in tests */ } }
}

/** Capped backfill: reads only title/salary/type of unparsed rows. */
export async function maintainJobFilters(db, { batch = 2000, maxBatches = 5 } = {}) {
  await ensureJobFilterSchema(db);
  let written = 0;
  for (let i = 0; i < maxBatches; i++) {
    const { results } = await db.prepare(
      `SELECT id,title,salary,job_type,employment_type FROM jobs
       WHERE salary_min_usd IS NULL ORDER BY created_at DESC LIMIT ?`
    ).bind(batch).all();
    if (!results?.length) return { written, complete: true };
    const stmts = results.map((r) => {
      const f = jobFilterFields(r);
      return db.prepare(
        "UPDATE jobs SET salary_min_usd=?,salary_max_usd=?,seniority=?,employment_norm=? WHERE id=?"
      ).bind(f.salary_min_usd, f.salary_max_usd, f.seniority, f.employment_norm, r.id);
    });
    await db.batch(stmts);
    written += results.length;
    if (results.length < batch) return { written, complete: true };
  }
  return { written, complete: false };
}

let trigger = null;
/** Locked/throttled Pages-side trigger (worker hourly is primary). */
export function maybeMaintainJobFilters(db) {
  if (trigger) return trigger;
  trigger = (async () => {
    await db.prepare(`CREATE TABLE IF NOT EXISTS job_filter_state(
      id INTEGER PRIMARY KEY, started_at TEXT, completed_at TEXT)`).run();
    const claim = await db.prepare(
      `INSERT INTO job_filter_state(id, started_at) VALUES(1, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET started_at=CURRENT_TIMESTAMP
       WHERE (completed_at IS NULL OR completed_at < datetime('now','-6 hours'))
         AND (started_at IS NULL OR started_at < datetime('now','-30 minutes'))`
    ).run();
    if (!(claim?.meta?.changes > 0)) return { skipped: true, written: 0 };
    const res = await maintainJobFilters(db, { batch: 2000, maxBatches: 10 });
    await db.prepare(res.complete
      ? "UPDATE job_filter_state SET completed_at=CURRENT_TIMESTAMP WHERE id=1"
      : "UPDATE job_filter_state SET started_at=NULL WHERE id=1").run();
    return { skipped: false, ...res };
  })().catch(() => ({ skipped: true, written: 0 })).finally(() => { trigger = null; });
  return trigger;
}
