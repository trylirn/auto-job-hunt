import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { renderDescriptionHtml } from "@/lib/sanitize";
import { displaySalary as reactDisplaySalary } from "@/lib/seo";
// @ts-expect-error shared JS module
import { isAdEligiblePage } from "../../functions/_shared/ad-eligibility.js";
// @ts-expect-error shared JS module
import { sanitizeHtml } from "../../functions/_shared/html.js";
// @ts-expect-error shared JS module
import { displaySalary } from "../../functions/_shared/seo.js";
// @ts-expect-error generated JS module
import { PRIVACY_HTML, TERMS_HTML } from "../../functions/_shared/legal-content.js";

describe("AdSense readiness", () => {
  it("dedupes repeated employer boilerplate", () => {
    const p = `<p>${"Equal opportunity employer statement. ".repeat(4)}</p>`;
    const out = sanitizeHtml(`<h2>Benefits</h2>${p}<h2>Benefits</h2>${p}`);
    expect(out.match(/Equal opportunity/g)).toHaveLength(4);
    expect(out.match(/<h2>Benefits<\/h2>/g)).toHaveLength(1);
  });
  it("serves full legal substance to crawlers", () => {
    expect(PRIVACY_HTML).toContain("Eplicant Limited");
    expect(PRIVACY_HTML).toContain("Third-party ads are not currently shown");
    expect(PRIVACY_HTML.length).toBeGreaterThan(10000);
    expect(TERMS_HTML).toContain("Advertising");
    expect(TERMS_HTML.length).toBeGreaterThan(10000);
  });
  it("ad allowlist excludes thin/gated/transactional pages", () => {
    expect(isAdEligiblePage({ path: "/blog/x", indexable: true, contentChars: 3000 })).toBe(true);
    expect(isAdEligiblePage({ path: "/job/x", indexable: true, contentChars: 1300 })).toBe(false);
    expect(isAdEligiblePage({ path: "/companies/x", indexable: true, contentChars: 3000, liveJobs: 0 })).toBe(false);
    expect(isAdEligiblePage({ path: "/login", indexable: true, contentChars: 3000 })).toBe(false);
    expect(isAdEligiblePage({ path: "/remote-jobs/x", indexable: true, contentChars: 3000, liveJobs: 30, hasSearchOrFilter: true })).toBe(false);
  });
  it("region consent defaults precede GA and no unverified ads.txt remains", () => {
    const html = fs.readFileSync("index.html", "utf8");
    // EEA/UK/CH denied-by-default (region) first, then granted elsewhere,
    // ads denied throughout, all before the gtag loader.
    expect(html.indexOf("analytics_storage: 'denied'")).toBeLessThan(
      html.indexOf("analytics_storage: 'granted'"),
    );
    expect(html.indexOf("consent', 'default'")).toBeLessThan(html.indexOf("gtag/js"));
    expect(html).toContain("region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH']");
    expect(html).not.toContain("ad_storage: 'granted'");
    expect(html).not.toContain("ad_personalization: 'granted'");
    expect(fs.existsSync("public/ads.txt")).toBe(false);
    const middleware = fs.readFileSync("functions/_middleware.js", "utf8");
    expect(middleware).not.toContain('"/sw.js", "/ads.txt"');
    // Crawler legal HTML carries the same region-based story.
    expect(PRIVACY_HTML).toContain("off until you opt in");
    expect(PRIVACY_HTML).toContain("Privacy choices");
    expect(TERMS_HTML).toContain("off until you opt in");
    expect(PRIVACY_HTML).not.toContain("without a consent banner");
  });
  it("legal numbering and spacing are clean", () => {
    expect(TERMS_HTML).toContain("15. External Links");
    expect(TERMS_HTML).toContain("16. Disclaimer");
    expect(TERMS_HTML).not.toContain("Policybefore");
    expect(TERMS_HTML).not.toContain("Policywill");
    expect(TERMS_HTML).toContain("Policy</a> will explain");
  });
  it("extracts a clear salary range from the description", () => {
    expect(displaySalary({ salary: null, description: "Base salary range: $113k-$159k per year." })).toBe("$113k–$159k");
    expect(displaySalary({ salary: null, description: "Bonus range: $20k-$40k." })).toBeNull();
    expect(displaySalary({ salary: null, description: "The base salary range does not include any bonuses, equity, or benefits. Sales roles are also eligible for incentive pay. United States Salary Range $113,000 — $159,000 USD" })).toBe("$113k–$159k");
    expect(displaySalary({ salary: null, description: "Total compensation includes equity. Annual pay range: £80,000 to £95,000." })).toBe("£80k–£95k");
  });
  it("dedupes exact short benefits list items", () => {
    const benefits = "<h2>Benefits</h2><ul><li>Health insurance</li><li>Remote work stipend</li></ul>";
    const out = sanitizeHtml(benefits + benefits);
    expect(out.match(/Health insurance/g)).toHaveLength(1);
    expect(out.match(/Remote work stipend/g)).toHaveLength(1);
    const gitlab = sanitizeHtml("<h2>How GitLab will support you</h2><ul><li>Be nefits to support your health, finances, and well-being</li><li>Parental leave</li></ul><h2>How GitLab Supports Full-Time Employees</h2><ul><li>Benefits to support your health, finances, and well-being</li><li>Parental Leave</li></ul><p>Country Hiring Guidelines</p>");
    expect(gitlab).not.toContain("How GitLab Supports Full-Time Employees");
    expect(gitlab.match(/Parental [Ll]eave/g)).toHaveLength(1);
    expect(gitlab).toContain("Country Hiring Guidelines");
    expect(renderDescriptionHtml(gitlab)).not.toContain("How GitLab Supports Full-Time Employees");
    expect(reactDisplaySalary({ salary: null, description: "United States Salary Range $113,000 — $159,000 USD" } as any)).toBe("$113k–$159k");
  });
});
