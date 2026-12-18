import { describe, expect, it } from "vitest";
import {
  applicantCountries, applyQueryToMeta, buildMeta, canonicalCountry,
  jobMetaDescription, jobPostingJsonLd, jobTitleTag, websiteJsonLd,
} from "@/lib/seo";
import { STATIC_ROUTES } from "@/lib/routes";
import { blogEntries, llmsResponse, validLastmod } from "../../functions/_middleware.js";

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
  it("job meta leads with eligibility, salary and the member benefit", () => {
    const d = jobMetaDescription({ ...job, salary: "$100K-$140K" });
    expect(d).toContain("United States");
    expect(d).toContain("$100K-$140K");
    expect(d).toContain("members unlock the apply link");
  });
});

describe("job titles have no ellipsis", () => {
  it("truncates at a word boundary and keeps Remote + location", () => {
    const t = jobTitleTag({
      id: "1",
      title: "Senior Principal Software Engineer, Distributed Systems and Platform Infrastructure",
      company: "Acme Corp", location: "Remote - United States",
    });
    expect(t).not.toContain("…");
    expect(t.length).toBeLessThanOrEqual(68);
    expect(t).toContain("(Remote, United States)");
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
    const multi = jobPostingJsonLd({ ...job, location: "Remote (United States | Canada)" }) as Record<string, unknown>;
    expect(JSON.stringify(multi.applicantLocationRequirements)).toContain("Canada");
  });
});

describe("validThrough", () => {
  it("past deadline is omitted, not fabricated", () => {
    const ld = jobPostingJsonLd({ ...job, apply_before_date: "2000-01-01" }) as Record<string, unknown>;
    expect(ld.validThrough).toBeUndefined();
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
  it("blog sitemap is empty on D1 failure, no duplicate guide URLs", async () => {
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    await expect(blogEntries(env)).resolves.toEqual([]);
  });
});

describe("llms + SearchAction", () => {
  it("llms.txt links pricing and resume check", async () => {
    const env = { DB: { prepare: () => { throw new Error("quota"); } } };
    const body = await (await llmsResponse(env, false)).text();
    expect(body).toContain("https://eplicant.com/pricing");
    expect(body).toContain("https://eplicant.com/resume-check");
  });
  it("WebSite schema has no SearchAction", () => {
    expect(JSON.stringify(websiteJsonLd)).not.toContain("SearchAction");
  });
});
