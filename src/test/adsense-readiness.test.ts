import { describe, expect, it } from "vitest";
import fs from "node:fs";
// @ts-expect-error shared JS module
import { isAdEligiblePage } from "../../functions/_shared/ad-eligibility.js";
// @ts-expect-error shared JS module
import { sanitizeHtml } from "../../functions/_shared/html.js";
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
  it("consent defaults precede GA and no unverified ads.txt remains", () => {
    const html = fs.readFileSync("index.html", "utf8");
    expect(html.indexOf("consent', 'default'")).toBeLessThan(html.indexOf("gtag/js"));
    expect(fs.existsSync("public/ads.txt")).toBe(false);
  });
});
