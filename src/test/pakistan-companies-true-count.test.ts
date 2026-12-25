// @ts-nocheck
/** Pakistan hub wiring + companies true count / junk / permanent copy. */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { COUNTRY_HUBS, getCountryHubBySlug, LEGACY_CITY_REDIRECTS } from "@/data/countryHubs";
import { COMPANIES_INDEX_GUIDE, COMPANY_GUIDE } from "@/data/pageContent";
import { COUNTRY_HUBS as SSR_HUBS, PAGE_CONTENT } from "../../functions/_shared/seo-data.js";
import { comboCountsFromRows, llmsCategoryCountryLines } from "../../functions/_middleware.js";
import { isJunkCompanyName } from "../../functions/_shared/companies.js";
import { onRequest } from "../../functions/api/[[path]].js";

describe("Pakistan country hub", () => {
  it("exists in React hubs (filter/index) and generated SSR hubs (sitemap/llms/API)", () => {
    const hub = getCountryHubBySlug("pakistan");
    expect(hub).toMatchObject({ name: "Pakistan", locationQuery: "Pakistan" });
    expect(COUNTRY_HUBS.filter((h) => h.slug === "pakistan")).toHaveLength(1);
    expect(SSR_HUBS.find((h) => h.slug === "pakistan")).toMatchObject({
      name: "Pakistan",
      heading: "Remote jobs you can do from Pakistan",
    });
    expect(LEGACY_CITY_REDIRECTS.karachi).toBe("/jobs/in/pakistan");
    expect(LEGACY_CITY_REDIRECTS.lahore).toBe("/jobs/in/pakistan");
  });

  it("counts Pakistan in combo hubs and llms country lines at the index threshold", () => {
    const rows = Array.from({ length: 15 }, (_, i) => ({
      title: `Software Engineer ${i}`,
      location: "Remote - Pakistan",
    }));
    expect(comboCountsFromRows(rows).get("software-engineering|pakistan")).toBe(15);
    const { countries } = llmsCategoryCountryLines(rows);
    expect(countries.some((l) => l.includes("/jobs/in/pakistan"))).toBe(true);
  });
});

describe("junk company names", () => {
  it("filters Third-Party, UUID, test and MyWorkday placeholders", () => {
    for (const name of [
      "Third-Party Job Posts",
      "Third Party",
      "third-party-job-posts",
      "Deaa6ad2 D184 436b B69e 17f761da1d94",
      "deaa6ad2-d184-436b-b69e-17f761da1d94",
      "Test",
      "Test Company",
      "Testing",
      "Demo Company",
      "Alteryx Wd108 Myworkdayjobs Com~Alteryxcareers",
      "Risepoint Wd503 Myworkdayjobs Com~Risepoint",
      "Myworkdaycenter",
    ]) {
      expect(isJunkCompanyName(name), name).toBe(true);
    }
  });

  it("keeps real companies containing those words", () => {
    for (const name of ["TestGorilla", "Third and Grove", "Workday", "Plan Left Llc", "Testing Times Media"]) {
      expect(isJunkCompanyName(name), name).toBe(false);
    }
  });
});

describe("permanent-directory copy", () => {
  it("does not claim every company is hiring or drops off", () => {
    const text = JSON.stringify([COMPANIES_INDEX_GUIDE, COMPANY_GUIDE, PAGE_CONTENT.COMPANIES_INDEX_GUIDE]);
    expect(text).not.toContain("at least one live fully remote role");
    expect(text).not.toContain("drop off this list");
    expect(text).toContain("permanent company directory");
    expect(text).toContain("zero");
  });
});

describe("companies true count and cap", () => {
  it("excludes junk from list, total and stats; total is true beyond the page cap", async () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER DEFAULT 1,created_at TEXT DEFAULT CURRENT_TIMESTAMP,listing_type TEXT,slug TEXT,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT,gumroad_sale_id TEXT,last_seen_at TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
INSERT INTO jobs(id,title,company,location,source,slug,posted_at) VALUES
 ('1','Role A','Real Co','Remote','greenhouse','a',CURRENT_TIMESTAMP),
 ('2','Role B','Other Co','Remote','lever','b',CURRENT_TIMESTAMP),
 ('3','Role C','Third-Party Job Posts','Remote','lever','c',CURRENT_TIMESTAMP),
 ('4','Role D','Deaa6ad2 D184 436b B69e 17f761da1d94','Remote','lever','d',CURRENT_TIMESTAMP),
 ('5','Role E','Test Company','Remote','lever','e',CURRENT_TIMESTAMP),
 ('6','Role F','Alteryx Wd108 Myworkdayjobs Com~Alteryxcareers','Remote','workday','f',CURRENT_TIMESTAMP);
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
        env, params: { path: path.split("?")[0].split("/") } });
      return { status: res.status, body: await res.json() };
    };

    const capped = await call("companies?limit=1");
    expect(capped.body.companies).toHaveLength(1);
    // True count (real directory incl. enrichment seed), not the cap and
    // not inflated by the four junk job companies above.
    const full = await call("companies?limit=45000");
    expect(capped.body.total).toBe(full.body.total);
    expect(full.body.companies).toHaveLength(full.body.total);
    const names = full.body.companies.map((c) => c.company);
    expect(names).toContain("Real Co");
    for (const junk of ["Third-Party Job Posts", "Test Company",
      "Alteryx Wd108 Myworkdayjobs Com~Alteryxcareers"]) {
      expect(names).not.toContain(junk);
    }
    expect(names.some((n) => /deaa6ad2/i.test(n))).toBe(false);

    const stats = await call("stats");
    expect(stats.body.companies).toBe(full.body.total);

    // Junk rows already in the directory table are purged / never counted.
    const stored = sqlite.prepare("SELECT name FROM companies").all().map((r) => r.name);
    expect(stored.some((n) => isJunkCompanyName(n))).toBe(false);
    expect(stored).toHaveLength(full.body.total);
  });
});
