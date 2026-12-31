import { describe, expect, it } from "vitest";
import {
  applicantCountries, applyQueryToMeta, buildMeta, canonicalCountry,
  isOfficeRequired, jobLeadLine, jobMetaDescription, jobPostingJsonLd, jobTitleTag, websiteJsonLd,
} from "@/lib/seo";
import { STATIC_ROUTES } from "@/lib/routes";
import { blogEntries, eventDetailPage, handleRequest, hubEvidenceHtml, llmsResponse, validLastmod } from "../../functions/_middleware.js";

const job = {
  id: "1", title: "Dev", company: "Acme", location: "Remote - United States",
  description: "x".repeat(2000), posted_at: new Date().toISOString(), is_remote: true,
};

describe("CTR titles/meta", () => {
  it("every static route title fits with the brand, no ellipsis", () => {
    for (const r of STATIC_ROUTES) {
      const meta = buildMeta({ title: r.title, description: r.description, path: r.path });
      expect(meta.title.length, r.path).toBeLessThanOrEqual(68);
      expect(meta.title, r.path).not.toContain("…");
      expect(meta.description.length, r.path).toBeLessThanOrEqual(155);
    }
  });
  it("job meta leads with eligibility, salary and the free apply link", () => {
    const d = jobMetaDescription({ ...job, salary: "$100K-$140K" });
    expect(d).toContain("United States");
    expect(d).toContain("$100K-$140K");
    expect(d).toContain("Search free; the apply link and contacts are free for"); // clamped at 155 chars
    expect(d).not.toContain("members unlock");
  });
  it("title carries salary and lead line states eligibility/salary/apply direct (2026-12-29)", () => {
    const j = { ...job, title: "Data Analyst", salary: "$100K-$140K" };
    expect(jobTitleTag(j)).toContain("$100K-$140K");
    expect(jobTitleTag(j)).toContain("United States");
    expect(jobLeadLine(j)).toBe("Remote Data Analyst at Acme — open to United States. Salary: $100K-$140K. Apply direct with the employer.");
    expect(jobLeadLine({ ...job, location: "Remote" })).toContain("eligibility not stated");
    expect(jobLeadLine({ ...job, location: "Remote" })).toContain("Salary: not stated");
  });
  it("segment routes registered indexable", () => {
    for (const path of ["/remote-jobs-worldwide", "/remote-jobs-with-salary", "/remote-jobs-in-europe", "/remote-jobs-in-asia", "/remote-jobs-in-north-america", "/remote-jobs-in-south-america", "/remote-jobs-in-oceania", "/remote-jobs-for-africans"])
      expect(STATIC_ROUTES.find((r) => r.path === path)?.indexable, path).toBe(true);
  });
});

describe("job titles keep the full job title (no duplicate titles)", () => {
  it("sheds decorations instead of cutting the differentiator", () => {
    // Regression: these distinct indexable jobs all used to get the title
    // "Enterprise Account Executive at Qualtrics (Remote, United States)".
    const variants = [
      "Enterprise Account Executive - K-12",
      "Enterprise Account Executive - SLG",
      "Enterprise Account Executive - Healthcare Providers (West)",
      "Enterprise Account Executive - Healthcare Providers (East)",
      "Enterprise Account Executive - Healthcare Providers (Central)",
      "Enterprise Account Executive - Financial Services, New York/Northeast",
    ];
    const titles = variants.map((title) =>
      jobTitleTag({ id: "1", title, company: "Qualtrics", location: "United States (Remote)" }));
    expect(new Set(titles).size).toBe(variants.length);
    titles.forEach((t, i) => {
      expect(t).toContain(variants[i]);
      expect(t).toContain("Qualtrics");
      expect(t).not.toContain("…");
    });
  });
  it("short titles keep brand, Remote and location within 68 chars", () => {
    const t = jobTitleTag({
      id: "1", title: "Staff Product Designer", company: "Kraken",
      location: "Remote - United Kingdom",
    });
    expect(t).toBe("Staff Product Designer at Kraken (Remote, United Kingdom) — Eplicant");
    expect(t.length).toBeLessThanOrEqual(68);
  });
  it("long titles run past 68 rather than lose their ending, capped at 100", () => {
    const t = jobTitleTag({
      id: "1",
      title: "Senior Principal Software Engineer, Distributed Systems and Platform Infrastructure",
      company: "Acme Corp", location: "Remote - United States",
    });
    expect(t).toBe(
      "Senior Principal Software Engineer, Distributed Systems and Platform Infrastructure at Acme Corp");
    expect(t).not.toContain("…");
    expect(t.length).toBeLessThanOrEqual(100);
  });
  it("absurdly long ATS titles are still cut at a word boundary", () => {
    const t = jobTitleTag({
      id: "1",
      title: "Principal Staff Senior Lead Software Engineering Manager ".repeat(4).trim(),
      company: "Acme Corp", location: "Remote - United States",
    });
    expect(t).not.toContain("…");
    expect(t.length).toBeLessThanOrEqual(68);
    expect(t).toContain("(Remote, United States)");
  });
  it("edge (functions/_shared/seo.js) and React titles agree", async () => {
    const edge = await import("../../functions/_shared/seo.js");
    const cases = [
      { title: "Dev", company: "Acme", location: "Remote - United States" },
      { title: "Enterprise Account Executive - Healthcare Providers (Central)", company: "Qualtrics", location: "United States (Remote)" },
      { title: "Senior Principal Software Engineer, Distributed Systems and Platform Infrastructure", company: "Acme Corp", location: "Remote" },
      { title: "Principal Staff Senior Lead Software Engineering Manager ".repeat(4).trim(), company: "Acme Corp", location: "Germany (Remote)" },
    ];
    for (const c of cases) {
      expect(edge.jobTitleTag(c)).toBe(jobTitleTag({ id: "1", ...c }));
    }
  });
});

describe("pagination noindex", () => {
  it("page 2+ is noindex,follow with its own canonical", () => {
    const meta = applyQueryToMeta(
      buildMeta({ title: "Remote Jobs", description: "Jobs.", path: "/" }), "?page=2");
    expect(meta.noindex).toBe(true);
    expect(meta.canonical).toBe("https://eplicant.com/?page=2");
    expect(meta.title).toContain("Page 2");
  });
  it("page 1 stays indexable", () => {
    const meta = applyQueryToMeta(
      buildMeta({ title: "Remote Jobs", description: "Jobs.", path: "/" }), "?page=1");
    expect(meta.noindex).toBeFalsy();
  });
});

describe("location schema parsing", () => {
  it("names only real countries", () => {
    expect(applicantCountries("Remote (US)")).toEqual(["United States"]);
    expect(applicantCountries("Remote: United States")).toEqual(["United States"]);
    expect(applicantCountries("Remote - US: Select locations")).toEqual(["United States"]);
    expect(applicantCountries("Canada - Remote (ON, AB, BC, or NS Only)")).toEqual(["Canada"]);
    expect(applicantCountries("Remote (United States | Canada)")).toEqual(["United States", "Canada"]);
    expect(applicantCountries("Remote - USA, CAN, MEX")).toEqual(["United States", "Canada", "Mexico"]);
    expect(applicantCountries("New York")).toEqual([]);
    expect(applicantCountries("San Francisco, California")).toEqual([]);
    expect(applicantCountries("Remote")).toEqual([]);
    expect(canonicalCountry("London, England")).toBe("United Kingdom");
    expect(canonicalCountry("Remote (United States | Canada)")).toBeNull();
  });
  it("empty location never claims Anywhere; regions map to countries", () => {
    const empty = jobPostingJsonLd({ ...job, location: "" }) as Record<string, unknown>;
    expect(empty.applicantLocationRequirements).toBeUndefined();
    expect(empty.jobLocationType).toBeUndefined();
    const emea = jobPostingJsonLd({ ...job, location: "EMEA Remote" }) as Record<string, unknown>;
    expect(emea.jobLocationType).toBe("TELECOMMUTE");
    expect(JSON.stringify(emea.applicantLocationRequirements)).toContain("United Kingdom");
    // Full regional list: an EMEA role must not read as ineligible in
    // Nigeria, Kenya or Spain in structured data.
    expect(JSON.stringify(emea.applicantLocationRequirements)).toContain("Nigeria");
    expect(JSON.stringify(emea.applicantLocationRequirements)).toContain("Kenya");
    expect(JSON.stringify(emea.applicantLocationRequirements)).toContain("Spain");
    const multi = jobPostingJsonLd({ ...job, location: "Remote (United States | Canada)" }) as Record<string, unknown>;
    expect(JSON.stringify(multi.applicantLocationRequirements)).toContain("Canada");
  });
});

describe("office-required detection", () => {
  it("flags hybrid work wording, not negations", () => {
    expect(isOfficeRequired("Melbourne-based team with hybrid work options")).toBe(true);
    expect(isOfficeRequired("Fully remote. No hybrid work, no office days.")).toBe(false);
    expect(isOfficeRequired("Work from anywhere in EMEA")).toBe(false);
  });
});

describe("validThrough", () => {
  it("past deadline sets validThrough in the past (closed), not fabricated future", () => {
    const ld = jobPostingJsonLd({ ...job, apply_before_date: "2000-01-01" }) as Record<string, unknown>;
    expect(ld.validThrough).toBe("2000-01-01T00:00:00.000Z");
  });
  it("date-only deadline runs to end of day", () => {
    const ld = jobPostingJsonLd({ ...job, apply_before_date: "2999-01-01" }) as Record<string, unknown>;
    expect(ld.validThrough).toBe("2999-01-01T23:59:59.999Z");
  });
  it("future/invalid datePosted is clamped to now", () => {
    const ld = jobPostingJsonLd({ ...job, posted_at: "2999-01-01" }) as Record<string, unknown>;
    expect(Date.parse(String(ld.datePosted))).toBeLessThanOrEqual(Date.now());
  });
});

describe("sitemap lastmod + blog fallback", () => {
  it("validLastmod rejects invalid/future dates", () => {
    expect(validLastmod("2026-12-01T10:00:00Z")).toBe("2026-12-01");
    expect(validLastmod("2999-01-01")).toBeNull();
    expect(validLastmod("junk")).toBeNull();
    expect(validLastmod(undefined)).toBeNull();
  });
  it("blog sitemap 503s on D1 failure instead of serving an empty 200", async () => {
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    await expect(blogEntries(env)).rejects.toThrow("quota");
    const res = await handleRequest({
      request: new Request("https://eplicant.com/sitemap-blog.xml"),
      env, next: async () => new Response("next"),
    });
    expect(res.status).toBe(503);
  });
  it("sitemap index 503s when D1 is down rather than truncating job chunks", async () => {
    // 2026-12-29 audit: falling back to 1 chunk edge-cached a truncated
    // index (~5k of ~52k jobs) for an hour. Retryable 503 is safer.
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    const res = await handleRequest({
      request: new Request("https://eplicant.com/sitemap.xml"),
      env, next: async () => new Response("next"),
    });
    expect(res.status).toBe(503);
  });
  it("sitemap-pages keeps /tools and guides when D1 is down", async () => {
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    const res = await handleRequest({
      request: new Request("https://eplicant.com/sitemap-pages.xml"),
      env, next: async () => new Response("next"),
    });
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain("<loc>https://eplicant.com/tools</loc>");
    expect(body).toContain("<loc>https://eplicant.com/guides/find-legitimate-remote-jobs</loc>");
  });
  it("/guides redirects to /blog and guide case normalises", async () => {
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    const ctx = (url) => ({
      request: new Request(url), env, next: async () => new Response("next"),
    });
    const guides = await handleRequest(ctx("https://eplicant.com/guides"));
    expect(guides.status).toBe(301);
    expect(guides.headers.get("location")).toContain("/blog");
    const cased = await handleRequest(ctx("https://eplicant.com/Guides/Find-Legitimate-Remote-Jobs"));
    expect(cased.status).toBe(301);
    expect(cased.headers.get("location")).toContain("/guides/find-legitimate-remote-jobs");
  });
  it("hub count date is the latest check shown, not today", () => {
    const html = hubEvidenceHtml(
      [{ title: "AE", company: "Acme", slug: "ae-12345678", posted_at: "2026-12-20", updated_at: "2026-12-21", salary: null }],
      { total: 4500 },
    );
    expect(html).toContain('Count last updated:</strong> <time datetime="2026-12-21">21 Dec 2026</time>');
  });
});

describe("llms + SearchAction", () => {
  it("llms.txt links resume check and carries no pricing (AEO rule)", async () => {
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    const body = await (await llmsResponse(env, false)).text();
    expect(body).not.toContain("https://eplicant.com/pricing");
    expect(body).toContain("https://eplicant.com/resume-check");
    expect(body).toContain("5 free checks");
  });
  it("WebSite schema has no SearchAction", () => {
    expect(JSON.stringify(websiteJsonLd)).not.toContain("SearchAction");
  });
});

describe("weekly audit 2026-12-30 redirects + event meta", () => {
  const env = { DB: { prepare: () => { throw new Error("quota"); } } };
  const get = (path: string) => handleRequest({
    request: new Request(`https://eplicant.com${path}`),
    env, next: async () => new Response("next"),
  });
  it("/account redirects to /profile, welcome post to /about", async () => {
    expect((await get("/account")).headers.get("location")).toContain("/profile");
    expect((await get("/blog/welcome-to-eplicant")).headers.get("location")).toContain("/about");
  });
  it("uppercase job slug 301s to lowercase instead of 410", async () => {
    const res = await get("/job/STAFF-ENGINEER-02991335");
    expect(res.status).toBe(301);
    expect(res.headers.get("location")).toContain("/job/staff-engineer-02991335");
  });
  it("event meta has no 'virtual virtual' and uses a human date", () => {
    const page = eventDetailPage({
      id: "x", title: "Veterans Career Fair", organizer: "Org", category: "Virtual career fair",
      format: "virtual", start_date: "2027-01-13", end_date: "2027-01-13",
      url: "https://example.com", description: "d", ticket_cost: "free",
    });
    expect(page.meta.description).not.toContain("virtual virtual");
    expect(page.meta.title).toContain("13 Jan 2027");
  });
});
