import { sitemapIndex, robotsResponse, isGone, pageShell, pager, companyLinksHtml, companyNameHtml } from "../../functions/_middleware.js";
import { HUB_MIN_JOBS, COMBO_MIN_JOBS, LEVEL_SKILL_MIN_JOBS } from "../../functions/_shared/seo.js";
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

  it("explicitly allows AI search, user-fetch and training bots and filters junk params", async () => {
    const body = await robotsResponse(false).text();
    for (const bot of ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "ClaudeBot",
      "Claude-Web", "anthropic-ai", "Claude-User", "PerplexityBot",
      "Perplexity-User", "Google-Extended", "GrokBot", "xAI-SearchBot",
      "Meta-ExternalAgent", "Meta-ExternalFetcher", "DuckAssistBot",
      "MistralAI-User", "cohere-ai", "Amazonbot", "CCBot",
      "Applebot-Extended", "Bytespider"]) {
      expect(body).toContain(`User-agent: ${bot}\nAllow: /`);
    }
    for (const param of ["utm_source", "fbclid", "gclid", "msclkid", "q", "sort", "filter"]) {
      expect(body).toContain(`Disallow: /*?${param}=`);
    }
    expect(body).not.toContain("Disallow: /answers");
    expect(body).not.toContain("Disallow: /faq");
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

describe("indexing concentration (2026-12-24 GSC fix)", () => {
  it("thin-hub thresholds stay raised in the middleware mirror", () => {
    expect(HUB_MIN_JOBS).toBe(10);
    expect(COMBO_MIN_JOBS).toBe(15);
    expect(LEVEL_SKILL_MIN_JOBS).toBe(15);
  });

  it("pager jump links reach deep pages", () => {
    const html = pager("/", 1, 300);
    expect(html).toContain('href="/?page=10"');
    expect(html).toContain('href="/?page=200"');
    expect(pager("/", 1, 3)).not.toContain("Jump to");
  });

  it("company link lists skip noindex thin hubs", () => {
    const html = companyLinksHtml(
      [
        { company: "Big Co", n: HUB_MIN_JOBS },
        { company: "Thin Co", n: HUB_MIN_JOBS - 1 },
      ],
      "Companies hiring"
    );
    expect(html).toContain("/companies/big-co");
    expect(html).not.toContain("thin-co");
    expect(companyLinksHtml([{ company: "Thin Co", n: 1 }], "x")).toBe("");
  });

  it("job-page company name links only to indexable company hubs", () => {
    expect(companyNameHtml("Big Co", HUB_MIN_JOBS)).toContain('href="/companies/big-co"');
    expect(companyNameHtml("Thin Co", HUB_MIN_JOBS - 1)).toBe("Thin Co");
    expect(companyNameHtml("Thin Co", 0)).not.toContain("<a");
  });

  it("footer links level/skill indexes, not every level hub", () => {
    const html = pageShell("<p>Body</p>");
    const footer = html.slice(html.indexOf("<footer"));
    expect(footer).toContain('href="/remote-jobs/level"');
    expect(footer).not.toMatch(/href="\/remote-jobs\/level\//);
  });
});
