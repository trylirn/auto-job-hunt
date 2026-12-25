// @ts-nocheck
/** Live failures after 4776a81: Pakistan hub/list, junk boards,
 * companies sitemap source, hub count-date lag. */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { hubLocationMatches, locationQuerySql } from "../../functions/_shared/location-match.js";
import { hubLocationMatches as hubLocationMatchesTs } from "@/lib/locationMatch";
import { isJunkCompanyName } from "../../functions/_shared/companies.js";
import { companyEntries, hubEvidenceHtml } from "../../functions/_middleware.js";
import { onRequest } from "../../functions/api/[[path]].js";

describe("Pakistan hub matching", () => {
  it("matches city-only locations in filter, hub, counts and sitemap", () => {
    for (const loc of ["Remote - Pakistan", "Karachi", "Lahore, PK", "Islamabad (Remote)", "Rawalpindi"]) {
      expect(hubLocationMatches("Pakistan", loc), loc).toBe(true);
      expect(hubLocationMatchesTs("Pakistan", loc), loc).toBe(true);
    }
    expect(hubLocationMatches("Pakistan", "Remote - India")).toBe(false);
    expect(locationQuerySql("Pakistan")).toContain("%Karachi%");
    expect(locationQuerySql("Pakistan")).toContain("%Islamabad%");
  });
});

describe("junk referral/test boards", () => {
  it("filters referral, prospect, candidate-experience and numeric boards", () => {
    for (const name of [
      "Referralsuseonly", "Ssreferrals", "Employee Referrals", "Referral Board",
      "Candidate Experience", "GitLab Prospects", "qualitygroup",
      "Rithumliboard", "84674", "123 456", "Talent Pool", "Future Opportunities",
    ]) expect(isJunkCompanyName(name), name).toBe(true);
  });
  it("keeps real digit-led and referral-adjacent brands", () => {
    for (const name of ["3M", "7-Eleven", "23andMe", "GitLab", "Quality Group", "ReferralMD", "Candidate Labs"]) {
      expect(isJunkCompanyName(name), name).toBe(false);
    }
  });
});

describe("companies sitemap permanent directory", () => {
  it("uses directory slugs, excludes zero/thin/junk, keeps live-not-yet-directory", async () => {
    const env = { DB: { prepare: (sql) => ({
      bind: () => ({ all: async () => ({ results: [] }) }),
      all: async () => sql.includes("FROM companies")
        ? { results: [
            { slug: "acme-inc", name: "Acme Inc", last_seen_at: "2026-12-20" },
            { slug: "dormant-co", name: "Dormant Co", last_seen_at: "2026-12-01" },
            { slug: "thin-co", name: "Thin Co", last_seen_at: "2026-12-20" },
            { slug: "ssreferrals", name: "Ssreferrals", last_seen_at: "2026-12-20" },
          ] }
        : { results: [
            { company: "Acme Inc.", n: 12, latest: "2026-12-24" },
            { company: "Thin Co", n: 3, latest: "2026-12-24" },
            { company: "Ssreferrals", n: 40, latest: "2026-12-24" },
            { company: "New Live Co", n: 15, latest: "2026-12-25" },
          ] },
    }) } };
    const entries = await companyEntries(env);
    expect(entries.map((e) => e.loc)).toEqual([
      "https://eplicant.com/companies/acme-inc",
      "https://eplicant.com/companies/new-live-co",
    ]);
    expect(entries[0].lastmod).toBe("2026-12-24");
  });
});

describe("hub count freshness", () => {
  it("uses hub-wide countUpdatedAt, not only shown rows", () => {
    const html = hubEvidenceHtml(
      [{ title: "AE", company: "Acme", slug: "ae-12345678", posted_at: "2026-12-20", updated_at: "2026-12-21", salary: null }],
      { total: 19, countUpdatedAt: "2026-12-25T06:00:00Z" },
    );
    expect(html).toContain('datetime="2026-12-25"');
    expect(html).toContain("latest check across all listings matching this page");
  });
});

describe("API jobs count agrees with hub", () => {
  it("primary-copy dedupe + Karachi alias + countUpdatedAt", async () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER DEFAULT 1,created_at TEXT,listing_type TEXT,slug TEXT,updated_at TEXT,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT,gumroad_sale_id TEXT,last_seen_at TEXT,closed_at TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
INSERT INTO jobs(id,title,company,location,source,slug,posted_at,created_at,updated_at) VALUES
 ('1','Engineer','Acme','Karachi','greenhouse','a','2026-12-24','2026-12-24','2026-12-25T06:00:00Z'),
 ('2','Engineer','Acme','Remote - Pakistan','lever','a-copy','2026-12-24','2026-12-24T01:00:00Z','2026-12-25T07:00:00Z'),
 ('3','Designer','Beta','Lahore','lever','b','2026-12-24','2026-12-24','2026-12-24T06:00:00Z'),
 ('4','PM','Gamma','Remote - India','lever','c','2026-12-24','2026-12-24','2026-12-25T08:00:00Z');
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
    const res = await onRequest({
      request: new Request("https://eplicant.com/api/jobs?location=Pakistan&listingType=jobs"),
      env, params: { path: ["jobs"] },
    });
    const body = await res.json();
    expect(body.totalCount).toBe(2);
    expect(body.jobs.map((j) => j.slug).sort()).toEqual(["a", "b"]);
    expect(body.countUpdatedAt).toBe("2026-12-25T06:00:00Z");
  });
});
