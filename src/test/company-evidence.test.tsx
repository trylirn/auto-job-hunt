// @ts-nocheck
/** Company-page evidence: counted only from live listings, no reviews. */
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { DatabaseSync } from "node:sqlite";
import {
  companyEvidenceFromRows, companyPageJsonLd as sharedJsonLd,
} from "../../functions/_shared/company-evidence.js";
import { companyEvidenceHtml } from "../../functions/_middleware.js";
import { onRequest } from "../../functions/api/[[path]].js";
import { CompanyEvidenceSection } from "@/pages/Companies";
import { companyPageJsonLd } from "@/lib/companySchema";

const rows = [
  { id: "1", slug: "eng-acme", title: "Senior Software Engineer", location: "Remote, Worldwide",
    salary: "$150k-$180k", posted_at: "2026-12-20", created_at: "2026-12-20", updated_at: "2026-12-24" },
  // Duplicate copy of the same title: collapsed to the oldest copy.
  { id: "2", slug: "eng-acme-2", title: "Senior Software Engineer", location: "Remote, Worldwide",
    salary: "$150k-$180k", posted_at: "2026-12-21", created_at: "2026-12-21", updated_at: "2026-12-24" },
  { id: "3", slug: "pm-acme", title: "Product Manager", location: "Remote - Canada",
    salary: "", posted_at: "2026-12-22", created_at: "2026-12-22", updated_at: "2026-12-23" },
  { id: "4", slug: "da-acme", title: "Data Analyst", location: "Remote",
    salary: null, posted_at: "2999-01-01", created_at: "2026-12-19", updated_at: "2026-12-19" },
];
const evidence = companyEvidenceFromRows(rows);

describe("company evidence computation", () => {
  it("dedupes titles and counts salary/eligibility/newest/categories from live rows", () => {
    expect(evidence.live_roles).toBe(3);
    expect(evidence.salary_stated).toBe(1);
    expect(evidence.eligibility).toEqual({ worldwide: 1, named_place: 1, not_stated: 1 });
    const e = evidence.eligibility;
    expect(e.worldwide + e.named_place + e.not_stated).toBe(evidence.live_roles);
    // Future posted_at is not evidence; newest real posting wins.
    expect(evidence.newest).toEqual({ title: "Product Manager", slug: "pm-acme", posted_at: "2026-12-22" });
    expect(evidence.latest_update).toBe("2026-12-24");
    expect(evidence.categories).toContainEqual(
      { slug: "software-engineering", name: "Software engineering", count: 1 });
    expect(evidence.categories.map((c) => c.slug)).toContain("product-management");
  });

  it("zero live rows produce zero evidence, never invented figures", () => {
    const zero = companyEvidenceFromRows([]);
    expect(zero.live_roles).toBe(0);
    expect(zero.salary_stated).toBe(0);
    expect(zero.newest).toBeNull();
    expect(zero.categories).toEqual([]);
    expect(zero.latest_update).toBeNull();
  });
});

describe("SSR company evidence block", () => {
  it("shows live counts, explicit no-reviews statement and guide/tools links, no pricing", () => {
    const html = companyEvidenceHtml("Acme", evidence);
    expect(html).toContain("What we can verify about Acme right now");
    expect(html).toContain("3 live fully remote roles");
    expect(html).toContain("1 of 3 live roles (33%) state a salary");
    expect(html).toContain("1 open worldwide, 1 labelled for a named place or region, and 1 with eligibility not stated");
    expect(html).toContain('href="/job/pm-acme"');
    expect(html).toContain("posted <time");
    expect(html).toContain('href="/remote-jobs/software-engineering"');
    expect(html).toContain("does not publish employee reviews or star ratings for Acme");
    expect(html).toContain('href="/tools"');
    expect(html).toContain('href="/guides/remote-job-interview-tips"');
    expect(html).toContain('href="/guides/find-legitimate-remote-jobs"');
    expect(html).not.toContain("/pricing");
    expect(html).not.toMatch(/\$\d/);
    expect(html.toLowerCase()).not.toContain("aggregateRating".toLowerCase());
  });

  it("zero-role company reports no current evidence and last-seen freshness", () => {
    const html = companyEvidenceHtml("Gone Co", companyEvidenceFromRows([]), "2026-11-02");
    expect(html).toContain("no live remote roles");
    expect(html).toContain("no current salary, eligibility or category evidence");
    expect(html).toContain("2026-11-02");
    expect(html).toContain("does not publish employee reviews or star ratings");
  });
});

describe("Organization schema (verified fields only)", () => {
  it("enriches from verified profile + live evidence, with WebPage dateModified, no rating", () => {
    const [org, page] = sharedJsonLd({
      name: "Acme", path: "/companies/acme", logo: "https://acme.com/logo.png",
      websiteUrl: "https://acme.com", linkedinUrl: "https://linkedin.com/company/acme",
      city: "Austin", country: "United States", evidence, lastSeenAt: null,
    });
    expect(org["@type"]).toBe("Organization");
    expect(org.url).toBe("https://acme.com");
    expect(org.sameAs).toEqual(["https://linkedin.com/company/acme"]);
    expect(org.address).toEqual({ "@type": "PostalAddress", addressLocality: "Austin", addressCountry: "United States" });
    expect(org.description).toContain("3 live fully remote roles");
    expect(org.description).toContain("1 state a salary");
    expect(org).not.toHaveProperty("aggregateRating");
    expect(org).not.toHaveProperty("review");
    expect(page["@type"]).toBe("WebPage");
    expect(page.dateModified).toBe("2026-12-24");
  });

  it("drops unverified/invalid fields and omits dateModified without a real date", () => {
    const [org, page] = sharedJsonLd({
      name: "Acme", path: "/companies/acme", logo: "not-a-url",
      websiteUrl: "javascript:alert(1)", linkedinUrl: null,
      city: null, country: null, evidence: null, lastSeenAt: null,
    });
    expect(org.url).toBe("https://eplicant.com/companies/acme");
    expect(org).not.toHaveProperty("logo");
    expect(org).not.toHaveProperty("sameAs");
    expect(org).not.toHaveProperty("address");
    expect(org).not.toHaveProperty("description");
    expect(page).not.toHaveProperty("dateModified");
  });

  it("React schema mirrors the SSR schema", () => {
    const co = {
      company: "Acme", company_logo: "https://acme.com/logo.png", jobs: 3, worldwide: 1,
      latest_posted_at: "2026-12-22", categories: null, slug: "acme",
      website_url: "https://acme.com", linkedin_url: "https://linkedin.com/company/acme",
      city: "Austin", country: "United States", evidence, last_seen_at: null,
    };
    const react = companyPageJsonLd(co, "acme");
    const ssr = sharedJsonLd({
      name: "Acme", path: "/companies/acme", logo: co.company_logo,
      websiteUrl: co.website_url, linkedinUrl: co.linkedin_url,
      city: co.city, country: co.country, evidence, lastSeenAt: null,
    });
    expect(react).toEqual(ssr);
  });
});

describe("React company evidence section", () => {
  it("renders the same counts, no-reviews statement and links", () => {
    render(<MemoryRouter><CompanyEvidenceSection name="Acme" evidence={evidence} /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /What we can verify about Acme/ })).toBeInTheDocument();
    expect(screen.getByText(/1 of 3 live roles \(33%\) state a salary/)).toBeInTheDocument();
    expect(screen.getByText(/does not publish employee reviews or star ratings for Acme/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /remote salary insights/ })).toHaveAttribute("href", "/tools");
    expect(screen.getByRole("link", { name: /remote job interview guide/ }))
      .toHaveAttribute("href", "/guides/remote-job-interview-tips");
    expect(screen.getByRole("link", { name: /how to find a legitimate remote job/ }))
      .toHaveAttribute("href", "/guides/find-legitimate-remote-jobs");
    expect(screen.getByRole("link", { name: "Product Manager" })).toHaveAttribute("href", "/job/pm-acme");
    expect(screen.queryByRole("link", { name: /pricing/i })).not.toBeInTheDocument();
  });
});

describe("single-company API evidence", () => {
  it("attaches live evidence to the detail response only", async () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,location TEXT,job_type TEXT,category TEXT,description TEXT,clean_description TEXT,apply_url TEXT,url TEXT,source TEXT,external_id TEXT,posted_at TEXT,salary TEXT,tags TEXT,company_logo TEXT,is_remote INTEGER DEFAULT 1,created_at TEXT,listing_type TEXT,slug TEXT,updated_at TEXT,apply_before TEXT,apply_before_date TEXT,archived_at TEXT,skills TEXT,employment_type TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT,submitter_email TEXT,payment_status TEXT,owner_id TEXT,apply_variants TEXT,gumroad_sale_id TEXT,last_seen_at TEXT);
CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,display_name TEXT,role TEXT);
INSERT INTO jobs(id,title,company,location,source,slug,salary,posted_at,created_at,updated_at) VALUES
 ('1','Senior Software Engineer','Acme','Remote, Worldwide','greenhouse','eng-acme','$150k','2026-12-20','2026-12-20','2026-12-24'),
 ('2','Senior Software Engineer','Acme','Remote, Worldwide','greenhouse','eng-acme-2','$150k','2026-12-21','2026-12-21','2026-12-24'),
 ('3','Product Manager','Acme','Remote - Canada','lever','pm-acme',NULL,'2026-12-22','2026-12-22','2026-12-23'),
 ('4','Old Role','Acme','Remote, Worldwide','lever','old-acme','$1','2026-12-01','2026-12-01','2026-12-01');
UPDATE jobs SET archived_at='2026-12-02' WHERE id='4';`);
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
    const detail = await call("companies/acme");
    expect(detail.status).toBe(200);
    expect(detail.body.company.evidence.live_roles).toBe(2);
    expect(detail.body.company.evidence.salary_stated).toBe(1);
    expect(detail.body.company.evidence.eligibility)
      .toEqual({ worldwide: 1, named_place: 1, not_stated: 0 });
    expect(detail.body.company.evidence.newest.title).toBe("Product Manager");
    const list = await call("companies?limit=5000");
    const acme = list.body.companies.find((c) => c.slug === "acme");
    expect(acme.evidence).toBeUndefined();
  });
});

describe("SSR company page (handleRequest, bot UA)", () => {
  it("serves evidence block, enriched Organization schema and count-first meta", async () => {
    const { handleRequest } = await import("../../functions/_middleware.js");
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`
CREATE TABLE jobs(id TEXT PRIMARY KEY,title TEXT,company TEXT,company_logo TEXT,location TEXT,category TEXT,description TEXT,clean_description TEXT,salary TEXT,posted_at TEXT,created_at TEXT,updated_at TEXT,archived_at TEXT,closed_at TEXT,apply_before_date TEXT,listing_type TEXT,source TEXT,slug TEXT,last_seen_at TEXT,payment_status TEXT,is_featured INTEGER DEFAULT 0,featured_until TEXT);
CREATE TABLE company_profiles(company TEXT PRIMARY KEY,slug TEXT UNIQUE,website_url TEXT,linkedin_url TEXT,careers_url TEXT,office_address TEXT,city TEXT,country TEXT);
INSERT INTO company_profiles VALUES('Acme','acme','https://acme.com','https://linkedin.com/company/acme',NULL,NULL,'Austin','United States');
INSERT INTO jobs(id,title,company,company_logo,location,salary,posted_at,created_at,updated_at,source,slug) VALUES
 ('1','Senior Software Engineer','Acme','https://acme.com/logo.png','Remote, Worldwide','$150k','2026-12-20','2026-12-20','2026-12-24','greenhouse','eng-acme'),
 ('2','Product Manager','Acme',NULL,'Remote - Canada',NULL,'2026-12-22','2026-12-22','2026-12-23','lever','pm-acme');`);
    class Stmt {
      constructor(sql) { this.sql = sql; this.args = []; }
      bind(...a) { this.args = a.map((x) => x ?? null); return this; }
      async first() { return sqlite.prepare(this.sql).get(...this.args) ?? null; }
      async all() { return { results: sqlite.prepare(this.sql).all(...this.args) }; }
      async run() { const r = sqlite.prepare(this.sql).run(...this.args);
        return { success: true, meta: { changes: Number(r.changes) } }; }
    }
    const shell = `<!doctype html><html><head><!--seo-head--><title>Generic</title><!--/seo-head--></head><body><div id="root"></div></body></html>`;
    const env = {
      DB: { prepare: (s) => new Stmt(s),
        batch: async (ss) => Promise.all(ss.map(async (s) =>
          s.sql.trim().toUpperCase().startsWith("SELECT")
            ? { results: (await s.all()).results }
            : (await s.run(), { results: [] }))) },
      ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) },
    };
    const res = await handleRequest({
      request: new Request("https://eplicant.com/companies/acme",
        { headers: { "user-agent": "ChatGPT-User/1.0" } }),
      env, next: async () => new Response(shell), waitUntil: () => {},
    });
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain("What we can verify about Acme right now");
    expect(html).toContain("1 of 2 live roles (50%) state a salary");
    expect(html).toContain("does not publish employee reviews or star ratings for Acme");
    expect(html).toContain('href="/tools"');
    expect(html).toContain('href="/guides/remote-job-interview-tips"');
    expect(html).toContain('href="/guides/find-legitimate-remote-jobs"');
    expect(html).toContain('"@type":"Organization"');
    expect(html).toContain('"sameAs":["https://linkedin.com/company/acme"]');
    expect(html).toContain('"addressLocality":"Austin"');
    expect(html).toContain('"dateModified":"2026-12-24"');
    expect(html).not.toContain("aggregateRating");
    expect(html).toContain("2 live fully remote roles on Eplicant: 1 state a salary, 1 open worldwide");
  });
});

describe("React evidence section degradation", () => {
  it("never claims zero roles when evidence failed to load but roles exist", () => {
    render(<MemoryRouter><CompanyEvidenceSection name="Acme" evidence={null} liveRoles={5} /></MemoryRouter>);
    expect(screen.getByText(/5 live roles on Eplicant right now, but the salary/)).toBeInTheDocument();
    expect(screen.queryByText(/no live remote roles/)).not.toBeInTheDocument();
  });
});
