// @ts-nocheck
/** Permanent company directory: jobs expire/delete, companies stay. */
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { onRequest } from "../../functions/api/[[path]].js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER DEFAULT 1,created_at TEXT DEFAULT CURRENT_TIMESTAMP,listing_type TEXT,slug TEXT,updated_at TEXT DEFAULT CURRENT_TIMESTAMP,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT,gumroad_sale_id TEXT,last_seen_at TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
INSERT INTO jobs(id,title,company,location,source,slug,posted_at) VALUES
 ('1','Live Role','Hiring Co','Remote','greenhouse','live-role',CURRENT_TIMESTAMP),
 ('2','Old Role','Gone Co','Remote','lever','old-role',CURRENT_TIMESTAMP);
UPDATE jobs SET archived_at=CURRENT_TIMESTAMP,apply_before_date='2000-01-01' WHERE id='2';
CREATE TABLE ats_boards(id TEXT PRIMARY KEY,company_name TEXT,remote_jobs_last INTEGER,last_success_at TEXT);
INSERT INTO ats_boards VALUES('x:history-co','History Co',3,CURRENT_TIMESTAMP);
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

describe("permanent companies", () => {
  it("keeps expired, seed-only and board-history companies with 0 jobs", async () => {
    const list = await call("companies?limit=5000");
    const bySlug = Object.fromEntries(list.body.companies.map((c) => [c.slug, c]));
    expect(bySlug["hiring-co"].jobs).toBe(1);
    expect(bySlug["gone-co"].jobs).toBe(0);
    expect(bySlug["history-co"].jobs).toBe(0);
    // Enrichment seed company with no job row here is recovered too.
    expect(bySlug["samsara"].jobs).toBe(0);
    const detail = await call("companies/gone-co");
    expect(detail.status).toBe(200);
    expect(detail.body.company.jobs).toBe(0);
    const stats = await call("stats");
    expect(stats.body.companies).toBe(list.body.total);
    expect(stats.body.hiring_companies).toBe(1);
    // Deleting the expired job row does not remove the company.
    sqlite.prepare("DELETE FROM jobs WHERE id='2'").run();
    const after = await call("companies/gone-co");
    expect(after.status).toBe(200);
  });
});
