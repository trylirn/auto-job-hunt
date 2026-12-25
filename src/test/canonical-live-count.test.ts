// @ts-nocheck
/** Canonical live count: hero stats, jobs list and llms.txt must agree.
 *  Duplicate company+title copies and opportunities are not extra jobs;
 *  raw COUNT(*) let the homepage hero spike far above the deduped list
 *  during ingestion (61,610 "open roles" vs ~27k live fully remote). */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { onRequest } from "../../functions/api/[[path]].js";
import { llmsResponse } from "../../functions/_middleware.js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER DEFAULT 1,created_at TEXT,listing_type TEXT,slug TEXT,updated_at TEXT,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,closed_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
CREATE TABLE posts(id TEXT,slug TEXT,title TEXT,excerpt TEXT,content_markdown TEXT,content_html TEXT,seo_title TEXT,meta_description TEXT,cover_image_url TEXT,author TEXT,category TEXT,tags TEXT,citations TEXT,published_at TEXT);
INSERT INTO jobs(id,title,company,location,source,slug,posted_at,created_at,updated_at,listing_type) VALUES
 ('1','Engineer','Acme','Remote - Worldwide','greenhouse','eng-1','2026-12-25','2026-12-25 01:00','2026-12-25 01:00','job'),
 -- duplicate copies of the same role (other boards/locations): not new jobs
 ('2','Engineer','Acme','Remote - Worldwide','lever','eng-2','2026-12-25','2026-12-25 02:00','2026-12-25 02:00','job'),
 ('3','Engineer','Acme','Remote, United States','ashby','eng-3','2026-12-25','2026-12-25 03:00','2026-12-25 03:00','job'),
 ('4','Designer','Beta','Remote, Canada','greenhouse','des-1','2026-12-25','2026-12-25 01:00','2026-12-25 01:00','job'),
 -- opportunity, expired and archived rows never count as live jobs
 ('5','Grant','Gamma','Remote - Worldwide','greenhouse','grant-1','2026-12-25','2026-12-25 01:00','2026-12-25 01:00','opportunity'),
 ('6','Old','Delta','Remote - Worldwide','greenhouse','old-1','2026-12-01','2026-12-01 01:00','2026-12-01 01:00','job');
UPDATE jobs SET apply_before_date='2000-01-01' WHERE id='6';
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
  batch: async (ss) => { const out = []; for (const s of ss) out.push(await s.all()); return out; } } };
const call = async (path) => {
  const res = await onRequest({ request: new Request(`https://eplicant.com/api/${path}`),
    env, params: { path: path.split("?")[0].split("/") } });
  return { status: res.status, body: await res.json() };
};

describe("canonical live fully remote count", () => {
  it("stats, jobs list and llms.txt all count primary copies only", async () => {
    const stats = await call("stats");
    expect(stats.body.jobs).toBe(2); // Engineer (x3 copies = 1) + Designer
    expect(stats.body.worldwide).toBe(1); // duplicate worldwide copies once
    expect(stats.body.hiring_companies).toBe(2);
    const list = await call("jobs?countOnly=1&listingType=jobs");
    expect(list.body.totalCount).toBe(stats.body.jobs);
    const llms = await (await llmsResponse(env, false)).text();
    expect(llms).toContain("- 2 live fully remote jobs from ");
  });

  it("hero label says live fully remote jobs, not generic open roles", () => {
    const index = readFileSync("src/pages/Index.tsx", "utf8");
    expect(index).toContain("live fully remote jobs`");
    expect(index).not.toContain("open roles`");
  });
});
