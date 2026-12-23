import { describe, expect, it } from "vitest";
import { hubLocationMatches, isWorldwideLocation } from "@/lib/locationMatch";
import { jobPostingJsonLd, parseSalary } from "@/lib/seo";

describe("isWorldwideLocation", () => {
  it("accepts explicit worldwide wording", () => {
    expect(isWorldwideLocation("Worldwide")).toBe(true);
    expect(isWorldwideLocation("Remote, Global")).toBe(true);
    expect(isWorldwideLocation("Anywhere")).toBe(true);
    expect(isWorldwideLocation("Anywhere in the world")).toBe(true);
  });
  it("rejects regional anywhere/global-function wording", () => {
    expect(isWorldwideLocation("Remote, Anywhere in North America")).toBe(false);
    expect(isWorldwideLocation("U.S. Anywhere")).toBe(false);
    expect(isWorldwideLocation("Remote Anywhere")).toBe(false);
    expect(isWorldwideLocation("Remote - US")).toBe(false);
    expect(isWorldwideLocation("Remote")).toBe(false);
    expect(isWorldwideLocation(null)).toBe(false);
  });
});

describe("hubLocationMatches", () => {
  it("matches US aliases but not Australia", () => {
    expect(hubLocationMatches("United States", "Remote - US")).toBe(true);
    expect(hubLocationMatches("United States", "Remote US")).toBe(true);
    expect(hubLocationMatches("United States", "US Remote")).toBe(true);
    expect(hubLocationMatches("United States", "Remote - Australia")).toBe(false);
  });
  it("matches UK aliases but not Ukraine", () => {
    expect(hubLocationMatches("United Kingdom", "Commercial Manager, UK&I (Remote)")).toBe(true);
    expect(hubLocationMatches("United Kingdom", "Remote - UK")).toBe(true);
    expect(hubLocationMatches("United Kingdom", "Remote - Ukraine")).toBe(false);
  });
  it("region hubs match eligibility aliases, country labels do not widen", () => {
    expect(hubLocationMatches("Europe", "Remote - EMEA")).toBe(true);
    expect(hubLocationMatches("Europe", "Remote (European Union)")).toBe(true);
    expect(hubLocationMatches("Europe", "Remote - Germany")).toBe(false);
    expect(hubLocationMatches("Latin America", "Remote - LATAM")).toBe(true);
    expect(hubLocationMatches("Asia-Pacific", "Remote - APAC")).toBe(true);
    expect(hubLocationMatches("MENA", "Remote - Middle East")).toBe(true);
    expect(hubLocationMatches("East Africa", "Remote - EMEA")).toBe(true);
    expect(hubLocationMatches("East Africa", "Remote - Kenya")).toBe(false);
  });
  it("worldwide hub uses explicit worldwide only", () => {
    expect(hubLocationMatches("Global", "Worldwide")).toBe(true);
    expect(hubLocationMatches("Global", "Remote, Anywhere in North America")).toBe(false);
  });
});

describe("JobPosting schema hygiene", () => {
  const base = {
    id: "1", title: "Engineer", company: "Acme", location: "Remote - France",
    description: "x".repeat(1500), posted_at: new Date().toISOString(),
    is_remote: true, job_type: "FullTime",
    apply_url: "https://boards.greenhouse.io/acme/jobs/1", slug: "engineer-1",
  };
  it("normalises employmentType and drops ATS sameAs", () => {
    const ld = jobPostingJsonLd(base) as Record<string, any>;
    expect(ld.employmentType).toBe("FULL_TIME");
    expect(ld.hiringOrganization.sameAs).toBeUndefined();
    expect(ld.applicantLocationRequirements).toEqual({ "@type": "Country", name: "France" });
  });
  it("salary parser ignores bonus ranges", () => {
    const s = parseSalary("$128K – $178K • $24K – $50K Bonus") as any;
    expect(s.value.minValue).toBe(128000);
    expect(s.value.maxValue).toBe(178000);
    expect(parseSalary("$150K OTE")).toBeNull();
  });
});
