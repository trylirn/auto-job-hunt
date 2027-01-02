// @ts-nocheck
/**
 * End-to-end payment-gateway simulation for Gumroad featured listings:
 * create job/company listing -> checkout URL -> simulated Gumroad ping
 * (form-encoded, exactly as Gumroad sends) -> publish/grant -> free-for-
 * all gating -> duplicate/refund/expiry. Runs the real Pages handler
 * against an in-memory SQLite fake D1. No live Gumroad/DB touched.
 */
import { describe, expect, it, beforeAll } from "vitest";
import { DatabaseSync } from "node:sqlite";
import { onRequest } from "../../functions/api/[[path]].js";

const sqlite = new DatabaseSync(":memory:");
sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT NOT NULL,company TEXT NOT NULL,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,listing_type TEXT,slug TEXT UNIQUE,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER NOT NULL DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_id TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT,gumroad_sale_id TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
`);
class Stmt {
  constructor(sql) { this.sql = sql; this.args = []; }
  bind(...args) { this.args = args.map((a) => (a === undefined ? null : a)); return this; }
  async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
  async run() {
    const r = sqlite.prepare(this.sql).run(...this.args);
    return { success: true, meta: { changes: Number(r.changes) } };
  }
}
const env = {
  DB: {
    prepare: (sql) => new Stmt(sql),
    batch: async (stmts) => { for (const s of stmts) await s.run(); },
  },
  GUMROAD_SELLER_ID: "seller-1",
  GUMROAD_PING_SECRET: "test-ping-secret",
  GUMROAD_PRODUCT_URL: "https://nokunato.gumroad.com/l/eplicant",
  GUMROAD_JOB_POSTING_URL: "https://nokunato.gumroad.com/l/eplicant-job-posting",
  GUMROAD_COMPANY_LISTING_URL: "https://nokunato.gumroad.com/l/eplicant-company-listing",
};
const call = async (path, init = {}) => {
  const request = new Request(`https://eplicant.com/api/${path}`, init);
  const res = await onRequest({ request, env, params: { path: path.split("?")[0].split("/") } });
  return { status: res.status, body: await res.json().catch(() => ({})) };
};
const ping = (fields) =>
  call("gumroad/ping?secret=test-ping-secret", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      seller_id: "seller-1", email: "boss@acme.com", test: "false", product_id: "jobprod1",
      resource_name: "sale", ...fields,
    }).toString(),
  });
const jobBody = (company) => ({
  title: "Operations Lead", company, location: "Remote (Worldwide)",
  job_type: "FullTime", category: "operations",
  description: "Lead operations for a fully remote team. ".repeat(6),
  apply_url: "https://acme.com/apply", salary: "$80k",
  submitter_email: "boss@acme.com",
  contacts: {
    founder: { name: "Ada Founder", title: "CEO", email: "ada@acme.com", linkedin_url: "https://www.linkedin.com/in/ada" },
    hr: { name: "Hana Hiring", title: "Head of Talent", email: "hana@acme.com", linkedin_url: "https://www.linkedin.com/in/hana" },
  },
});
const RESUME = "Operations lead with CRM, onboarding and analytics experience. ".repeat(8);

describe("Gumroad featured listings end-to-end (simulated pings)", () => {
  let jobId, jobSlug;

  it("creates a pending $25 job with a Gumroad checkout URL; apply link free even pre-payment", async () => {
    const r = await call("jobs", { method: "POST", body: JSON.stringify(jobBody("Acme")) });
    expect(r.status).toBe(201);
    jobId = r.body.id; jobSlug = r.body.slug;
    expect(r.body.price_usd).toBe(25);
    const u = new URL(r.body.checkout_url);
    expect(u.origin + u.pathname).toBe("https://nokunato.gumroad.com/l/eplicant-job-posting");
    expect(u.searchParams.get("listing_type")).toBe("job");
    expect(u.searchParams.get("listing_id")).toBe(jobId);

    // Paywall removed 2026-12-31: not featured yet, but the job and its
    // apply link are already free for everyone signed out.
    const before = await call(`jobs/${jobSlug}`);
    expect(before.body.members_only).toBe(false);
    expect(before.body.free_for_all).toBe(false);
    expect(before.body.apply_url).toBe("https://acme.com/apply");
  });

  it("ignores a wrong-price ping, then publishes + ungates on the $25 sale ping", async () => {
    const wrong = await ping({ price: "2400", sale_id: "sale-wrong",
      "url_params[listing_type]": "job", "url_params[listing_id]": jobId });
    expect(wrong.body).toMatchObject({ ok: true, ignored: true, reason: "amount_mismatch" });

    const sale = await ping({ price: "2500", sale_id: "sale-job-1",
      "url_params[listing_type]": "job", "url_params[listing_id]": jobId });
    expect(sale.body).toMatchObject({ ok: true, granted: "job", published: true });

    const row = sqlite.prepare("SELECT * FROM jobs WHERE id=?").get(jobId);
    expect(row.payment_status).toBe("paid");
    expect(row.is_featured).toBe(1);
    expect(row.archived_at).toBeNull();
    const days = (Date.parse(row.featured_until.replace(" ", "T") + "Z") - Date.now()) / 864e5;
    expect(days).toBeGreaterThan(29); expect(days).toBeLessThan(31);

    // Anonymous: apply link free, featured flag set, payment_status not leaked.
    const after = await call(`jobs/${jobSlug}`);
    expect(after.body.free_for_all).toBe(true);
    expect(after.body.members_only).toBe(false);
    expect(after.body.apply_url).toBe("https://acme.com/apply");
    expect(after.body.payment_status).toBeUndefined();

    // Duplicate ping is idempotent.
    const dup = await ping({ price: "2500", sale_id: "sale-job-1",
      "url_params[listing_type]": "job", "url_params[listing_id]": jobId });
    expect(dup.body).toMatchObject({ ok: true, duplicate: true });
  });

  it("founder/HR contacts free signed-out in the paid job context; plain page locks nothing", async () => {
    const ctx = await call(`companies/acme?job=${jobSlug}`);
    expect(ctx.body.company.free_for_all).toBe(true);
    expect(ctx.body.company.founders[0]).toMatchObject({ name: "Ada Founder", email: "ada@acme.com" });
    expect(ctx.body.company.hiring_managers[0]).toMatchObject({ name: "Hana Hiring", email: "hana@acme.com" });
    expect(ctx.body.company.founders[0].contact_locked).toBe(false);

    // Plain company page: no featured flag, and nothing is locked.
    // (Employer-supplied submission contacts are merged only in the job
    // context above; Acme has no profile contacts, so both lists are
    // empty here rather than locked previews.)
    const plain = await call("companies/acme");
    expect(plain.body.company.free_for_all).toBe(false);
    expect(plain.body.company.founders).toEqual([]);
    expect(plain.body.company.hiring_managers).toEqual([]);
    expect(JSON.stringify(plain.body)).not.toContain('"contact_locked":true');
  });

  it("resume check against the paid job is free anonymously; other checks still gated", async () => {
    const free = await call("resume-check", { method: "POST",
      body: JSON.stringify({ resume: RESUME, job_slug: jobSlug }) });
    expect(free.status).toBe(200);
    expect(free.body).toMatchObject({ ok: true, access: "paid_job", free_for_all: true });

    const gated = await call("resume-check", { method: "POST",
      body: JSON.stringify({ resume: RESUME, job_description: "x".repeat(200) }) });
    expect(gated.status).toBe(401);
  });

  it("company listing $49: checkout, sale ping publishes, duplicate + refund revoke", async () => {
    const r = await call("checkout/sponsored", { method: "POST", body: JSON.stringify({
      name: "Acme", email: "boss@acme.com", website_url: "https://acme.com",
      target_url: "https://acme.com/pricing", tagline: "Ops tool" }) });
    expect(r.status).toBe(200);
    expect(r.body.price_usd).toBe(49);
    const u = new URL(r.body.checkout_url);
    expect(u.origin + u.pathname).toBe("https://nokunato.gumroad.com/l/eplicant-company-listing");
    expect(u.searchParams.get("listing_id")).toBe(r.body.listing_id);

    expect((await call("sponsored")).body.listings).toHaveLength(0);
    const sale = await ping({ price: "4900", sale_id: "sale-co-1",
      "url_params[listing_type]": "company", "url_params[listing_id]": r.body.listing_id });
    expect(sale.body).toMatchObject({ ok: true, granted: "company", published: true });
    const listed = (await call("sponsored")).body.listings;
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe("Acme");

    const refund = await ping({ price: "4900", sale_id: "sale-co-1", resource_name: "refund", refunded: "true",
      "url_params[listing_type]": "company", "url_params[listing_id]": r.body.listing_id });
    expect(refund.body).toMatchObject({ ok: true, revoked: "company" });
    expect((await call("sponsored")).body.listings).toHaveLength(0);
  });

  it("expiry ends the featured flag but the job stays free; refund archives it", async () => {
    sqlite.prepare("UPDATE jobs SET featured_until=datetime('now','-1 day') WHERE id=?").run(jobId);
    const expired = await call(`jobs/${jobSlug}`);
    expect(expired.body.free_for_all).toBe(false);
    expect(expired.body.members_only).toBe(false);
    expect(expired.body.apply_url).toBe("https://acme.com/apply");

    const refund = await ping({ price: "2500", sale_id: "sale-job-1", resource_name: "refund", refunded: "true",
      "url_params[listing_type]": "job", "url_params[listing_id]": jobId });
    expect(refund.body).toMatchObject({ ok: true, revoked: "job" });
    const row = sqlite.prepare("SELECT * FROM jobs WHERE id=?").get(jobId);
    expect(row.payment_status).toBe("refunded");
    expect(row.is_featured).toBe(0);
    expect(row.archived_at).not.toBeNull();
  });

  it("refund ping arriving before the sale ping never grants", async () => {
    const r = await call("jobs", { method: "POST", body: JSON.stringify(jobBody("Beta")) });
    const id = r.body.id;
    await ping({ price: "2500", sale_id: "sale-early-refund", resource_name: "refund", refunded: "true",
      "url_params[listing_type]": "job", "url_params[listing_id]": id });
    const sale = await ping({ price: "2500", sale_id: "sale-early-refund",
      "url_params[listing_type]": "job", "url_params[listing_id]": id });
    expect(sale.body).toMatchObject({ ok: true, ignored: true, reason: "already_refunded" });
    const row = sqlite.prepare("SELECT * FROM jobs WHERE id=?").get(id);
    expect(row.payment_status).toBe("pending");
    expect(row.is_featured).toBe(0);
  });

  it("stores the company website favicon as the job logo (no logo upload)", async () => {
    const r = await call("jobs", {
      method: "POST",
      body: JSON.stringify({ ...jobBody("Gamma"), company_website: "https://www.gamma.io/about" }),
    });
    expect(r.status).toBe(201);
    const row = sqlite.prepare("SELECT company_logo FROM jobs WHERE id=?").get(r.body.id);
    expect(row.company_logo).toContain("gamma.io");
    // No website -> no guessed logo.
    const bare = await call("jobs", { method: "POST", body: JSON.stringify(jobBody("Delta")) });
    const bareRow = sqlite.prepare("SELECT company_logo FROM jobs WHERE id=?").get(bare.body.id);
    expect(bareRow.company_logo).toBeNull();
  });

  it("rejects pings from another seller", async () => {
    const r = await ping({ seller_id: "someone-else", price: "2500", sale_id: "sale-x",
      "url_params[listing_type]": "job", "url_params[listing_id]": jobId });
    expect(r.status).toBe(403);
  });
});
