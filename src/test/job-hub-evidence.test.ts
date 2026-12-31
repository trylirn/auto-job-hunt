import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { jobPostingJsonLd } from "@/lib/seo";
import {
  jobKeyTakeawaysHtml, hubEvidenceHtml, hubJsonLd, validDay,
} from "../../functions/_middleware.js";

const base = {
  id: "1", slug: "dev-acme-12345678", title: "Dev", company: "Acme",
  location: "Remote - Canada", job_type: "Full-time",
  description: "x".repeat(2000), is_remote: true,
  posted_at: "2026-12-20T00:00:00Z", updated_at: "2026-12-24T00:00:00Z",
};

describe("job Key takeaways (SSR)", () => {
  it("states eligibility, salary, posted/last-checked and direct apply", () => {
    const html = jobKeyTakeawaysHtml({ ...base, salary: "$100K-$140K" });
    expect(html).toContain("<h2>Key takeaways</h2>");
    expect(html).toContain("Remote · Canada");
    expect(html).toContain("$100K-$140K (stated by employer)");
    expect(html).toContain('<time datetime="2026-12-20">2026-12-20</time>');
    expect(html).toContain("Last checked by Eplicant");
    expect(html).toContain('<time datetime="2026-12-24">2026-12-24</time>');
    expect(html).toContain("No deadline stated by employer");
    expect(html).toContain("Apply directly with the employer");
    expect(html).toContain("The direct apply link to the employer's hiring system is free for everyone.");
    expect(html).not.toContain("Members unlock");
    // No pricing on this AEO surface.
    expect(html).not.toMatch(/\$\d+\s*(\/|per|month)/i);
  });

  it("never assumes worldwide or invents salary/dates when unstated", () => {
    const html = jobKeyTakeawaysHtml({
      ...base, location: "Remote", salary: null, posted_at: null, updated_at: null,
    });
    expect(html).toContain("eligibility not stated");
    expect(html).toContain("Do not assume this role is open worldwide");
    expect(html).not.toContain("Anywhere");
    expect(html).toContain("Salary:</strong> Not stated by employer");
    expect(html).toContain("Date not stated");
    expect(html).toContain("No check date recorded");
  });

  it("closed jobs are honest: no apply route, closed date shown", () => {
    const html = jobKeyTakeawaysHtml(base, { closed: true, closedAt: "2026-12-23T00:00:00Z" });
    expect(html).toContain("Closed — not accepting applications");
    expect(html).toContain("2026-12-23");
    expect(html).toContain("there is no apply link for this role");
    expect(html).not.toContain("Members unlock");
    expect(html).not.toContain("Apply before");
  });

  it("featured free-for-all says the direct link is free, still no price", () => {
    const html = jobKeyTakeawaysHtml(base, { freeForAll: true, applyHref: "https://example.com/apply" });
    expect(html).toContain("apply link is free for everyone");
    expect(html).not.toContain("$25");
  });
});

describe("hub freshness + salary evidence", () => {
  const rows = [
    { ...base, salary: "$100K-$140K" },
    { ...base, id: "2", slug: "pm-acme-87654321", title: "PM", salary: null,
      posted_at: "2026-12-22T00:00:00Z", updated_at: "2026-12-25T00:00:00Z" },
  ];
  it("scopes freshness/salary claims to listings shown, links evidence", () => {
    const html = hubEvidenceHtml(rows, { total: 348 });
    expect(html).toContain("348 live roles match this page; 2 shown here");
    expect(html).toContain("Newest listing shown was posted");
    expect(html).toContain("2026-12-22");
    expect(html).toContain("last checked by Eplicant up to");
    expect(html).toContain("2026-12-25");
    expect(html).toContain("1 of the 2 listings shown state a salary");
    expect(html).toContain('href="/job/dev-acme-12345678"');
    expect(html).toContain("$100K-$140K");
    expect(html).toContain('href="/tools"');
  });
  it("claims no pay figure when no shown listing states one", () => {
    const html = hubEvidenceHtml([{ ...base, salary: null }], { total: 10 });
    expect(html).toContain("None of the 1 listings shown state a salary");
    expect(html).toContain("no pay figure is claimed");
  });
  it("empty hub renders nothing; future/invalid dates are dropped", () => {
    expect(hubEvidenceHtml([], { total: 0 })).toBe("");
    expect(validDay("2999-01-01")).toBeNull();
    expect(validDay("junk")).toBeNull();
    expect(validDay("2026-12-01T10:00:00Z")).toBe("2026-12-01");
  });
  it("hub schema is CollectionPage + ItemList with real positions", () => {
    const ld = hubJsonLd({ name: "Jobs", path: "/jobs/in/canada", total: 348, rows, page: 2 }) as any[];
    expect(ld.map((x) => x["@type"])).toEqual(["CollectionPage", "ItemList"]);
    expect(ld[1].numberOfItems).toBe(348);
    expect(ld[1].itemListElement[0].position).toBe(25);
    expect(ld[1].itemListElement[0].url).toBe("https://eplicant.com/job/dev-acme-12345678");
  });
});

describe("JobPosting schema honesty (React + edge agree)", () => {
  it("no stated deadline => no fabricated validThrough", async () => {
    const edge = await import("../../functions/_shared/seo.js");
    for (const fn of [jobPostingJsonLd, edge.jobPostingJsonLd]) {
      const ld = fn({ ...base, salary: null }) as Record<string, unknown>;
      expect(ld.validThrough).toBeUndefined();
      expect(ld.baseSalary).toBeUndefined();
    }
  });
  it("baseSalary only from a stated salary; bonus-only is not base", async () => {
    const edge = await import("../../functions/_shared/seo.js");
    for (const fn of [jobPostingJsonLd, edge.jobPostingJsonLd]) {
      const stated = fn({ ...base, salary: "$100K-$140K" }) as any;
      expect(stated.baseSalary.value).toMatchObject({ minValue: 100000, maxValue: 140000, unitText: "YEAR" });
      const bonus = fn({ ...base, salary: "$50K bonus" }) as Record<string, unknown>;
      expect(bonus.baseSalary).toBeUndefined();
      const deadline = fn({ ...base, apply_before_date: "2999-01-01" }) as Record<string, unknown>;
      expect(deadline.validThrough).toBe("2999-01-01T23:59:59.999Z");
    }
  });
});

describe("wiring", () => {
  const mw = readFileSync("functions/_middleware.js", "utf8");
  it("SSR fetches updated_at and renders takeaways + hub evidence", () => {
    expect(mw).toContain("created_at,updated_at,apply_before_date");
    expect(mw).toContain("posted_at,updated_at");
    expect(mw).toContain("${takeaways}");
    // country, level/skill, combo, category hubs
    expect(mw.match(/hubEvidenceHtml\(/g)?.length).toBeGreaterThanOrEqual(5); // def + 4 hubs
    expect(mw.match(/\.\.\.hubJsonLd\(/g)?.length).toBe(4);
  });
  it("React JobDetail renders the same Key takeaways, no pricing", () => {
    const src = readFileSync("src/pages/JobDetail.tsx", "utf8");
    expect(src).toContain('aria-label="Key takeaways"');
    expect(src).toContain("eligibility not stated by the employer");
    expect(src).toContain("Last checked by Eplicant");
    const section = src.slice(src.indexOf("const takeaways"), src.indexOf("return (", src.indexOf("const takeaways")));
    expect(section).not.toMatch(/\$\d/);
  });
});
