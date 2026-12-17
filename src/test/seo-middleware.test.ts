import { sitemapIndex, robotsResponse, isGone, pageShell } from "../../functions/_middleware.js";
import { describe, expect, it } from "vitest";

describe("sitemap index", () => {
  it("is parseable XML with lastmod per child", () => {
    const xml = sitemapIndex([
      { name: "sitemap-pages.xml", lastmod: "2026-12-16" },
      { name: "sitemap-jobs.xml", lastmod: "2026-12-16T10:00:00Z" },
    ]);
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://eplicant.com/sitemap-pages.xml</loc><lastmod>2026-12-16</lastmod>");
    expect(xml).toContain("<lastmod>2026-12-16</lastmod>");
  });
});

describe("robots", () => {
  it("lists index and child sitemaps", async () => {
    const body = await robotsResponse(false).text();
    for (const n of ["sitemap.xml", "sitemap-pages.xml", "sitemap-jobs.xml",
      "sitemap-categories.xml", "sitemap-companies.xml", "sitemap-blog.xml"]) {
      expect(body).toContain(`Sitemap: https://eplicant.com/${n}`);
    }
  });
});

describe("expired jobs", () => {
  it("gone when archived or past apply-before", () => {
    expect(isGone({ archived_at: "2026-01-01" })).toBe(true);
    expect(isGone({ apply_before_date: "2000-01-01" })).toBe(true);
    expect(isGone({ apply_before_date: "2999-01-01" })).toBe(false);
    expect(isGone(null)).toBe(true);
  });
});

describe("server-rendered footer", () => {
  it("shows the newsletter link and slides featured-on badges", () => {
    const html = pageShell("<p>Body</p>");
    const footer = html.slice(html.indexOf("<footer"));
    expect(footer).toContain('href="/newsletter">Newsletter</a>');
    expect(footer).toContain('class="featured-marquee"');
    expect(footer).toContain("featured-marquee-track");
    expect(footer).toContain("animation-play-state:paused");
    expect(footer.match(/Featured on/g)?.length).toBeGreaterThan(6);
  });
});
