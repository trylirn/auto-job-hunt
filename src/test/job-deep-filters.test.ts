// @ts-nocheck
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
// @ts-expect-error plain JS shared module
import { jobFilterFields, normalizeEmployment, maintainJobFilters, capPostedAt } from "../../functions/_shared/job-filters.js";
// @ts-expect-error plain JS shared module
import { parseUsdAmounts } from "../../functions/_shared/salary-benchmarks.js";
import { readFileSync } from "node:fs";
// @ts-expect-error plain JS Pages Function
import { onRequest } from "../../functions/api/[[path]].js";

describe("deep filters materialisation", () => {
  it("parses USD range to numeric min/max", () => {
    expect(jobFilterFields({ title: "Senior Engineer", salary: "$120k - $160k", job_type: "FullTime" }))
      .toEqual({ salary_min_usd: 120000, salary_max_usd: 160000, seniority: "Senior", employment_norm: "Full-time" });
  });
  it("non-USD salary parses to 0, never estimated (MXN $ is not USD)", () => {
    for (const s of ["£60,000", "MXN $1,500,000", "$80,000 MXN", "MX$900k", "$1.2M pesos",
      "CA$290K – CA$350K", "R$300k", "€97K", "SGD 150k", "₱45K per month"]) {
      expect(parseUsdAmounts(s), s).toEqual([]);
      expect(jobFilterFields({ title: "Designer", salary: s }).salary_max_usd, s).toBe(0);
    }
    expect(jobFilterFields({ title: "Designer" }).salary_max_usd).toBe(0);
  });
  it("annualises hourly/monthly USD and parses bare range ends", () => {
    expect(parseUsdAmounts("$50/hr")).toEqual([104000]);
    expect(parseUsdAmounts("$5,000 per month")).toEqual([60000]);
    expect(parseUsdAmounts("$120k - 160k")).toEqual([120000, 160000]);
    expect(parseUsdAmounts("USD 120,000 - 160,000")).toEqual([120000, 160000]);
    expect(parseUsdAmounts("120k-160k USD")).toEqual([120000, 160000]);
    expect(parseUsdAmounts("US$150k")).toEqual([150000]);
    expect(parseUsdAmounts("$128K – $178K • $24K – $50K Bonus")).toEqual([128000, 178000]);
  });
  it("normalises employment variants comprehensively", () => {
    const cases = {
      FullTime: "Full-time", "Full-time Employee": "Full-time", "Regular - Full Time": "Full-time",
      PartTime: "Part-time", "Part-time": "Part-time",
      Contract: "Contract", Contractor: "Contract", Contracting: "Contract",
      "Independent Contractor": "Contract", "Contract-to-hire": "Contract",
      "Full-time contractor": "Contract", "Part-time contract": "Contract",
      Temporary: "Contract", Temp: "Contract", Seasonal: "Contract",
      "Fixed-Term": "Contract", "1099": "Contract", Consultant: "Contract",
      Freelance: "Freelance", Freelancer: "Freelance", "Freelance-Remote": "Freelance",
      Intern: "Internship", Internship: "Internship",
      Volunteer: "Volunteer", Volunteering: "Volunteer",
      Remote: "", Hybrid: "",
    };
    for (const [input, want] of Object.entries(cases)) {
      expect(normalizeEmployment(input), input).toBe(want);
    }
    expect(normalizeEmployment(null, "Contractor")).toBe("Contract");
    // First stated value wins over a conflicting second value.
    expect(normalizeEmployment("Contract", "FullTime")).toBe("Contract");
  });
  it("API filters use indexed columns, minimum-salary semantics, no description scan", () => {
    const api = readFileSync("functions/api/[[path]].js", "utf8");
    // Pays-at-least semantics: range start, max only as fallback.
    expect(api).toContain("salary_min_usd>=?");
    expect(api).toContain("(salary_min_usd IS NULL OR salary_min_usd=0) AND salary_max_usd>=?");
    expect(api).toContain("seniority=?");
    expect(api).toContain("employment_norm=?");
    expect(api).toContain("salary_max_usd DESC,posted_at DESC");
    const mig = readFileSync("migrations/0025_live_test_fixes.sql", "utf8");
    expect(mig).toContain("jobs_salary_min_live");
    expect(mig).toContain("agg_cache");
  });
  it("deep-filter request awaits backfill with a timeout; agg_cache materialisation", () => {
    const api = readFileSync("functions/api/[[path]].js", "utf8");
    expect(api).toContain("await awaitJobFilterBackfill(env.DB,800)");
    expect(api).toContain('"totalCount":0');
    expect(api).toContain("__v','cost6'");
    const mw = readFileSync("functions/_middleware.js", "utf8");
    // Deploy must bust fixed edge-cache keys or old hero/API ordering sticks
    // for the TTL; featured pin only while unexpired (align API).
    expect(mw).toContain("v45-sort-posted-2027-01-02");
    expect(mw).toContain("(is_featured=1 AND featured_until>CURRENT_TIMESTAMP) DESC, posted_at DESC");
    expect(api).toContain("agg_cache");
    expect(api).toContain("companies-directory-v2");
    expect(api).toContain("stats-v4");
    expect(api).toContain("MAX(CASE WHEN posted_at<=CURRENT_TIMESTAMP THEN posted_at END) last_checked");
    // Posted only (Isaac 2027-01-02): default sort employer posted date,
    // hero latest job posted aligns top card; no Added label anywhere.
    expect(api).toContain("'posted_at DESC,created_at DESC'");
    const row = readFileSync("src/components/JobRow.tsx", "utf8");
    expect(row).not.toContain("Added");
    expect(row).toContain("Posted {posted}");
    const detail = readFileSync("src/pages/JobDetail.tsx", "utf8");
    expect(detail).not.toContain("Added");
    expect(detail).toContain('"Posted by employer"');
    expect(api).not.toContain("like(['title','company','description']");
    const jf = readFileSync("functions/_shared/job-filters.js", "utf8");
    expect(jf).toContain("schema_state");
    expect(jf).toContain("jf_v3_salary_cursor");
    expect(jf).toContain("DROP INDEX IF EXISTS jobs_filter_unparsed");
    const browser = readFileSync("src/components/JobBrowser.tsx", "utf8");
    expect(browser).toContain("Pays $");
  });
});

describe("posted_at freshness cap", () => {
  it("caps date-only/future posted_at at first-seen, keeps older dates", () => {
    // Zoho date-only 2 Jan first seen 1 Jan 19:00 UTC (Isaac 2027-01-02)
    expect(capPostedAt("2027-01-02T00:00:00.000Z", "2027-01-01T19:00:59.186Z"))
      .toBe("2027-01-01T19:00:59.186Z");
    // Same-day midnight first seen that morning
    expect(capPostedAt("2027-01-02T00:00:00.000Z", "2027-01-02T06:01:14.978Z"))
      .toBe("2027-01-02T06:01:14.978Z");
    // Older stated day and real timestamps unchanged
    expect(capPostedAt("2026-12-30T00:00:00.000Z", "2027-01-02T06:01:14.978Z"))
      .toBe("2026-12-30T00:00:00.000Z");
    expect(capPostedAt("2027-01-01T21:24:02.724Z", "2027-01-02T06:01:14.978Z"))
      .toBe("2027-01-01T21:24:02.724Z");
    expect(capPostedAt(null, "2027-01-02T06:01:14.978Z")).toBeNull();
  });
});

describe("phased capped reparse (v3)", () => {
  it("corrects MXN salary, missed employment variants and unparsed rows", async () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,salary TEXT,job_type TEXT,employment_type TEXT,
 salary_min_usd INTEGER,salary_max_usd INTEGER,seniority TEXT,employment_norm TEXT,
 created_at TEXT,posted_at TEXT,archived_at TEXT);
CREATE TABLE schema_state(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
INSERT INTO schema_state VALUES('job_filters_v3','done',CURRENT_TIMESTAMP);
INSERT INTO jobs VALUES
 ('mxn','Engineer','MXN $1,500,000','Contracting',NULL,1500000,1500000,'Mid','','2027-01-01','2027-01-01',NULL),
 ('usd','Senior Engineer','$120k - $160k','FullTime',NULL,120000,160000,'Senior','Full-time','2027-01-01','2027-01-01',NULL),
 ('unp','Designer',NULL,'Freelancer',NULL,NULL,NULL,NULL,NULL,'2027-01-01','2027-01-01',NULL),
 ('sea','Support',NULL,'Seasonal',NULL,0,0,'Mid','','2027-01-01','2027-01-01',NULL);
`);
    class Stmt {
      constructor(sql) { this.sql = sql; this.args = []; }
      bind(...a) { this.args = a.map((x) => x ?? null); return this; }
      async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
      async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
      async run() { const r = sqlite.prepare(this.sql).run(...this.args);
        return { success: true, meta: { changes: Number(r.changes) } }; }
    }
    const db = { prepare: (s) => new Stmt(s),
      batch: async (ss) => { for (const s of ss) await s.run(); } };
    const res = await maintainJobFilters(db, { batch: 2, maxBatches: 30 });
    expect(res.complete).toBe(true);
    const rows = Object.fromEntries(
      sqlite.prepare("SELECT * FROM jobs").all().map((r) => [r.id, r]));
    expect(rows.mxn.salary_max_usd).toBe(0);
    expect(rows.mxn.employment_norm).toBe("Contract");
    expect(rows.usd.salary_max_usd).toBe(160000);
    expect(rows.unp.employment_norm).toBe("Freelance");
    expect(rows.sea.employment_norm).toBe("Contract");
  });
});

describe("API deep filters + agg_cache (integration)", () => {
  it("Contract variants, pays-at-least salaryMin, USD salary sort, directory agg", async () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER DEFAULT 1,created_at TEXT DEFAULT CURRENT_TIMESTAMP,listing_type TEXT,slug TEXT,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT,gumroad_sale_id TEXT,last_seen_at TEXT,closed_at TEXT,salary_min_usd INTEGER,salary_max_usd INTEGER,seniority TEXT,employment_norm TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
INSERT INTO jobs(id,title,company,location,job_type,source,slug,posted_at,salary,salary_min_usd,salary_max_usd,seniority,employment_norm) VALUES
 ('a','Engineer A','Co A','Remote','Contractor','lever','a',CURRENT_TIMESTAMP,'$50k - $200k',50000,200000,'Mid','Contract'),
 ('b','Engineer B','Co B','Remote','Contracting','lever','b',CURRENT_TIMESTAMP,'$160k - $180k',160000,180000,'Mid','Contract'),
 ('c','Engineer C','Co C','Remote','Seasonal','lever','c',CURRENT_TIMESTAMP,'MXN $1,500,000',0,0,'Mid','Contract'),
 ('d','Engineer D','Co D','Remote','FullTime','ashby','d',CURRENT_TIMESTAMP,'$300k',300000,300000,'Mid','Full-time');
`);
    class Stmt {
      constructor(sql) { this.sql = sql; this.args = []; }
      bind(...a) { this.args = a.map((x) => x ?? null); return this; }
      async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
      async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
      async run() { const r = sqlite.prepare(this.sql).run(...this.args);
        return { success: true, meta: { changes: Number(r.changes) } }; }
    }
    const env = { DB: { prepare: (s) => new Stmt(s),
      batch: async (ss) => { for (const s of ss) await s.run(); } } };
    const call = async (path) => {
      const res = await onRequest({ request: new Request(`https://eplicant.com/api/${path}`),
        env, params: { path: path.split("?")[0].split("/") }, waitUntil: () => {} });
      return { status: res.status, body: await res.json() };
    };
    const contract = await call("jobs?jobType=Contract&pageSize=50");
    expect(contract.body.totalCount).toBe(3);
    // Pays at least $150k: B (starts 160k) + D (300k); A starts at 50k
    // and must not pass on its 200k max.
    const floor = await call("jobs?salaryMin=150000&pageSize=50");
    expect(floor.body.jobs.map((j) => j.id).sort()).toEqual(["b", "d"]);
    const sorted = await call("jobs?sortBy=salary&pageSize=50");
    expect(sorted.body.jobs.map((j) => j.id)).toEqual(["d", "a", "b", "c"]);
    const companies = await call("companies?limit=5");
    expect(companies.body.companies).toHaveLength(5);
    expect(companies.body.total).toBeGreaterThan(1000);
    const agg = sqlite.prepare(
      "SELECT payload FROM agg_cache WHERE key='companies-directory-v2'").get();
    expect(JSON.parse(agg.payload)).toHaveLength(companies.body.total);
    const stats = await call("stats");
    expect(stats.body.companies).toBe(companies.body.total);
    expect(stats.body.snapshot).toBeUndefined();
  });
});
