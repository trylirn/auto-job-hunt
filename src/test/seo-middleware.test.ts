import { sitemapIndex, robotsResponse, llmsCategoryCountryLines, isGone, isClosedWithinRetention, CLOSED_RETENTION_DAYS, pageShell, pager, companyLinksHtml, companyNameHtml, jobEntries, companiesFromRows } from "../../functions/_middleware.js";
import { readFileSync } from "node:fs";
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

describe("jobs sitemap entries", () => {
  it("dedupes to the oldest primary copy without a SQL self-join", async () => {
    const desc = "x".repeat(1500);
    const rows = [
      { id: "1", slug: "pm-acme-11111111", title: "PM", company: "Acme", location: "Canada", posted_at: "2026-12-20", created_at: "2026-12-20", clean_description: desc },
      { id: "2", slug: "pm-acme-22222222", title: "PM", company: "Acme", location: "Canada", posted_at: "2026-12-21", created_at: "2026-12-21", clean_description: desc },
      { id: "3", slug: "thin-acme-33333333", title: "Thin", company: "Acme", location: "Canada", posted_at: "2026-12-21", created_at: "2026-12-21", clean_description: "short" },
    ];
    const env = { DB: { prepare: (sql: string) => {
      expect(sql).not.toContain("NOT EXISTS");
      expect(sql).not.toContain("length(");
      return { bind: () => ({ all: async () => ({ results: rows }) }) };
    } } };
    const entries = await jobEntries(env as never, 1);
    expect(entries.map((e) => e.loc)).toEqual(["https://eplicant.com/job/pm-acme-11111111"]);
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
      expect(body).toContain(`User-agent: ${bot}\n`);
    }
    for (const param of ["utm_source", "fbclid", "gclid", "msclkid", "q", "sort", "filter"]) {
      expect(body).toContain(`Disallow: /*?${param}=`);
    }
    expect(body).toContain("Disallow: /account");
    expect(body).toContain("Disallow: /admin/");
    expect(body).toContain("Disallow: /cdn-cgi/");
    expect(body).not.toContain("Disallow: /answers");
    expect(body).not.toContain("Disallow: /faq");
    // Grouped robots (2026-12-28): rules once, not per-bot (63KB -> ~3.5KB).
    expect(body.match(/Allow: \//g)).toHaveLength(1);
    expect(body.length).toBeLessThan(6000);
  });
});

describe("closed jobs (20-day retention)", () => {
  const now = Date.parse("2026-12-24T10:00:00Z");
  it("accessible bannered for 20 days, gone after", () => {
    expect(CLOSED_RETENTION_DAYS).toBe(20);
    // Closed yesterday / 19 days ago / exactly 20 days: still accessible.
    for (const closed_at of ["2026-12-23T10:00:00Z", "2026-12-05T10:00:00Z", "2026-12-04T10:00:00Z"]) {
      const job = { archived_at: closed_at, closed_at };
      expect(isClosedWithinRetention(job, now)).toBe(true);
      expect(isGone(job, now)).toBe(false);
    }
    // 21 days closed: 410.
    expect(isGone({ archived_at: "2026-12-03T10:00:00Z", closed_at: "2026-12-03T10:00:00Z" }, now)).toBe(true);
    // Deadline passed 3 days ago: closed page; 30 days ago: gone.
    expect(isGone({ apply_before_date: "2026-12-21" }, now)).toBe(false);
    expect(isGone({ apply_before_date: "2026-11-24" }, now)).toBe(true);
    expect(isGone({ apply_before_date: "2999-01-01" }, now)).toBe(false);
    // Hidden/pending rows never accessible; live job not gone.
    expect(isGone({ source: "seed" }, now)).toBe(true);
    expect(isGone({ archived_at: "2026-12-23", payment_status: "pending" }, now)).toBe(true);
    expect(isGone({}, now)).toBe(false);
    expect(isGone(null, now)).toBe(true);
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
    expect(footer.match(/rel="dofollow"/g)).toHaveLength(6);
    expect(footer.match(/rel="nofollow"/g)).toHaveLength(18);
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

import { handleRequest, avoidEmailProtection, llmsResponse, SITEMAP_CHUNK } from "../../functions/_middleware.js";

const shell = `<!doctype html><html><head><!--seo-head--><title>Generic</title><!--/seo-head--></head><body><div id="root"></div><a href="mailto:trylirn@gmail.com">trylirn@gmail.com</a></body></html>`;
function mockContext(path: string, ua = "Mozilla/5.0", jobRow: Record<string, unknown> | null = null) {
  const rows = Array.from({ length: 567 }, (_, i) => ({
    id: String(i), slug: `product-manager-${i}-abcd1234`, title: "Product Manager Python",
    company: "Acme", location: "Canada", salary: "$100k", posted_at: "2026-12-24",
  }));
  const statement = (sql: string, args: unknown[] = []) => ({
    sql, args,
    bind(...next: unknown[]) { return statement(sql, next); },
    async first() {
      if (sql.includes("COUNT(*)")) return { n: 567 };
      if (jobRow && /FROM jobs WHERE (slug|id) = \?/.test(sql)) return jobRow;
      return null;
    },
    async all() {
      if (sql.includes("SELECT title, location")) return { results: rows };
      if (sql.includes("GROUP BY company")) return { results: [{ company: "Acme", n: 30 }] };
      if (sql.includes("SELECT title, salary")) return { results: [] };
      return { results: rows.slice(0, 2) };
    },
  });
  const env = {
    DB: {
      prepare: (sql: string) => statement(sql),
      batch: async (stmts: ReturnType<typeof statement>[]) =>
        Promise.all(stmts.map(async (s) => ({ results: s.sql.includes("COUNT(*)")
          ? [{ n: 567 }] : (await s.all()).results }))),
    },
    ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) },
  };
  return {
    request: new Request(`https://eplicant.com${path}`, { headers: { "user-agent": ua } }),
    env,
    next: async () => new Response(shell),
    waitUntil: () => {},
  } as never;
}

describe("ChatGPT read fixes", () => {
  it.each([
    ["/jobs/in/canada", "567 Remote Jobs — Canada", "567 remote jobs open to people in Canada"],
    ["/remote-jobs/product-management", "567 Remote Product Manager Jobs", "567 remote product manager jobs hiring now"],
    ["/remote-jobs/product-management/in/canada", "567 Remote Product Manager Jobs — Canada", "567 remote product manager jobs open to people in Canada"],
  ])("initial HTML for %s is count-first before JS", async (path, title, h1) => {
    for (const ua of ["Mozilla/5.0", "ChatGPT-User/1.0"]) {
      const res = await handleRequest(mockContext(path, ua));
      const html = await res.text();
      expect(res.status).toBe(200);
      expect(html).toContain(`<title data-rh="true">${title}`);
      expect(html).toContain(`<h1>${h1}</h1>`);
      expect(html).toContain("567 live");
      // SSR seed: React's first render must stay count-first instead of
      // flashing the loading state (generic heading / 0) over this HTML.
      expect(html).toContain(
        `<script id="eplicant-ssr-seed" type="application/json">{"path":"${path}","totalCount":567}</script>`
      );
      expect(html).not.toContain("0 live roles");
      expect(html).not.toContain("No live roles right now");
    }
  });

  it("seeds level hubs but not filtered hub URLs", async () => {
    const level = await (await handleRequest(mockContext("/remote-jobs/skill/python"))).text();
    expect(level).toContain(
      '<script id="eplicant-ssr-seed" type="application/json">{"path":"/remote-jobs/skill/python","totalCount":567}</script>'
    );
    // A filtered view's count differs from the unfiltered hub seed.
    const filtered = await (await handleRequest(mockContext("/jobs/in/canada?search=react"))).text();
    expect(filtered).not.toContain("eplicant-ssr-seed");
  });

  it("alias redirects work in one hop, including trailing slash", async () => {
    for (const [path, location] of [
      ["/questions", "/faq"], ["/questions/?utm_source=chatgpt", "/faq?utm_source=chatgpt"],
      ["/is-eplicant-legit", "/answers"], ["/is-eplicant-legit/", "/answers"],
    ]) {
      const res = await handleRequest(mockContext(path, "ChatGPT-User/1.0"));
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(location);
    }
  });

  it("crawler HTML avoids Cloudflare email-protection utility URLs", async () => {
    const res = await handleRequest(mockContext("/answers", "ChatGPT-User/1.0"));
    const html = await res.text();
    expect(html).not.toContain("mailto:");
    expect(html).not.toContain("trylirn@gmail.com");
    expect(html).not.toContain("/cdn-cgi/l/email-protection");
    expect(html).toContain("trylirn [at] gmail.com");
    expect(avoidEmailProtection('<a href="mailto:trylirn@gmail.com">trylirn@gmail.com</a>'))
      .toBe('<a href="/contact">trylirn [at] gmail.com</a>');
  });

  it("homepage bot HTML renders live count and jobs", async () => {
    const res = await handleRequest(mockContext("/", "ChatGPT-User/1.0"));
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain("567 live fully remote jobs are listed on Eplicant right now");
    expect(html).toContain("Product Manager");
  });

  it("trailing-punctuation and literal pattern URLs redirect instead of 404", async () => {
    for (const [path, location] of [
      ["/answers.", "/answers"], ["/contact.", "/contact"],
      ["/job/{slug}", "/"], ["/companies/{company-slug}", "/companies"],
      ["/remote-jobs/{category}/in/{country}", "/remote-jobs"],
      ["/remote-jobs/level/{level}", "/remote-jobs"],
      ["/jobs/in/{country}", "/jobs/in"], ["/events/{event-slug}", "/events"],
      ["/EVENTS", "/events"], ["/ACCOUNT", "/account"], ["/Write-For-Us", "/write-for-us"],
    ]) {
      const res = await handleRequest(mockContext(path, "ChatGPT-User/1.0"));
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(location);
    }
  });

  it("company page resolves by direct slug lookup, unknown slug 404s", async () => {
    const res = await handleRequest(mockContext("/companies/acme", "ChatGPT-User/1.0"));
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("Remote jobs at Acme");
    const missing = await handleRequest(mockContext("/companies/no-such-co", "ChatGPT-User/1.0"));
    expect(missing.status).toBe(404);
  });

  it("crawler HTML spells out every email, not only the contact email", () => {
    expect(avoidEmailProtection("<p>Apply: jobs@acme.example or trylirn@gmail.com</p>"))
      .toBe("<p>Apply: jobs [at] acme.example or trylirn [at] gmail.com</p>");
  });

  it("unknown closed-looking job slugs stay 410", async () => {
    const res = await handleRequest(mockContext("/job/closed-role-abcd1234", "ChatGPT-User/1.0"));
    expect(res.status).toBe(410);
  });

  it("recently closed job: 200 initial HTML, Closed banner, noindex, no apply, similar live jobs", async () => {
    const closedAt = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const jobRow = {
      id: "job-1", slug: "product-manager-acme-abcd1234", title: "Product Manager",
      company: "Acme", location: "Canada", salary: "$100k", posted_at: "2026-12-01",
      created_at: "2026-12-01", clean_description: "<p>Own the roadmap.</p>",
      description: "<p>Own the roadmap.</p>", archived_at: closedAt, closed_at: closedAt,
      apply_url: "https://example.com/apply", url: "https://example.com/apply",
      source: "greenhouse", listing_type: "job", is_featured: 0, payment_status: null,
    };
    for (const ua of ["Mozilla/5.0", "ChatGPT-User/1.0"]) {
      const res = await handleRequest(mockContext("/job/product-manager-acme-abcd1234", ua, jobRow));
      const html = await res.text();
      expect(res.status).toBe(200);
      expect(res.headers.get("x-robots-tag")).toBe("noindex");
      expect(html).toContain("Closed: Product Manager");
      expect(html).toContain("not accepting applications");
      expect(html).toContain("Applications closed");
      expect(html).toContain("Similar live remote jobs");
      expect(html).toContain('name="robots" content="noindex, follow"');
      expect(html).not.toContain("Apply now");
      expect(html).not.toContain("example.com/apply");
      expect(html).not.toContain('"@type":"JobPosting"');
      expect(html).not.toContain("is hiring a remote");
    }
  });

  it("job closed over 20 days ago returns 410", async () => {
    const closedAt = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000).toISOString();
    const jobRow = {
      id: "job-2", slug: "old-role-abcd1234", title: "Old Role", company: "Acme",
      location: "Canada", archived_at: closedAt, closed_at: closedAt,
      source: "greenhouse", listing_type: "job", payment_status: null,
    };
    const res = await handleRequest(mockContext("/job/old-role-abcd1234", "ChatGPT-User/1.0", jobRow));
    expect(res.status).toBe(410);
  });
});

describe("AEO audit gaps (combo first line, llms thresholds, static fallbacks)", () => {
  it("combo initial HTML first paragraph is count-first, not Updated-first", async () => {
    const res = await handleRequest(mockContext("/remote-jobs/product-management/in/canada", "ChatGPT-User/1.0"));
    const html = await res.text();
    expect(html).toContain(
      "<p>567 live fully remote product manager jobs explicitly open to people in Canada"
    );
    expect(html).not.toContain("<p>Updated");
  });

  it("llms category/country lines list only hubs clearing HUB_MIN_JOBS, with counts", () => {
    const rows = [
      ...Array.from({ length: HUB_MIN_JOBS }, (_, i) => ({
        title: `Product Manager ${i}`, location: "Remote - Canada",
      })),
      ...Array.from({ length: HUB_MIN_JOBS - 1 }, (_, i) => ({
        title: `Designer ${i}`, location: "Remote - Germany",
      })),
    ];
    const { categories, countries } = llmsCategoryCountryLines(rows);
    expect(categories.join("\n")).toContain("/remote-jobs/product-management");
    expect(categories.join("\n")).toContain(`${HUB_MIN_JOBS} live jobs`);
    expect(categories.join("\n")).not.toContain("/remote-jobs/design");
    expect(countries.join("\n")).toContain("/jobs/in/canada");
    expect(countries.join("\n")).not.toContain("/jobs/in/germany");
    expect(countries.join("\n")).not.toContain("people in worldwide");
  });

  it("segment pages SSR for bots with real listing links (2026-12-29)", async () => {
    for (const [path, title] of [["/remote-jobs-worldwide", "Anyone Can Apply"], ["/remote-jobs-with-salary", "Salary Stated"]]) {
      const res = await handleRequest(mockContext(path, "ChatGPT-User/1.0"));
      expect(res.status, path).toBe(200);
      const body = await res.text();
      expect(body, path).toContain(title);
      expect(body, path).toContain("/remote-jobs-for-africans");
    }
  });

  it("static robots/llms fallbacks match dynamic rules, no pricing on AEO surfaces", () => {
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(robots).toContain("Disallow: /account");
    expect(robots).toContain("Disallow: /admin/");
    expect(robots).toContain("Disallow: /cdn-cgi/");
    for (const name of ["public/llms.txt", "public/llm.txt"]) {
      const llms = readFileSync(name, "utf8");
      expect(llms).toContain("## Best starting points");
      expect(llms.toLowerCase()).not.toContain("pricing");
      expect(llms.toLowerCase()).not.toContain("gumroad");
      expect(llms).not.toMatch(/\$\d/);
      // Pattern URLs must not be fetchable absolute URLs (crawlers fetched
      // /job/{slug} literally, 2026-12-31 audit).
      expect(llms).not.toMatch(/https:\/\/eplicant\.com\/[^\s]*\{/);
    }
  });
});

describe("D1 failure never becomes a false 404/410 (2026-12-28 audit)", () => {
  const failingContext = (path: string) => ({
    request: new Request(`https://eplicant.com${path}`, { headers: { "user-agent": "ChatGPT-User/1.0" } }),
    env: { DB: { prepare: () => { throw new Error("D1 unavailable"); },
      batch: async () => { throw new Error("D1 unavailable"); } },
      ASSETS: { fetch: async () => new Response(shell) } },
    next: async () => new Response(shell),
    waitUntil: () => {},
  } as never);

  it("live-looking job slug 503s with Retry-After when D1 fails, not 410", async () => {
    const res = await handleRequest(failingContext("/job/some-live-role-abcd1234"));
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("120");
  });

  it("company slug 503s when D1 fails, not 404", async () => {
    const res = await handleRequest(failingContext("/companies/some-real-company"));
    expect(res.status).toBe(503);
  });

  it("trailing bracket punctuation redirects like a full stop", async () => {
    for (const [path, location] of [["/about)", "/about"], ["/answers).", "/answers"], ["/faq]", "/faq"]]) {
      const res = await handleRequest(mockContext(path, "ChatGPT-User/1.0"));
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(location);
    }
  });

  it("literal llms.txt URL-pattern placeholders redirect to their section", async () => {
    for (const [path, location] of [["/job/{slug}", "/"], ["/company/{slug}", "/companies"],
      ["/remote-jobs/{category}/in/{country}", "/remote-jobs"], ["/jobs/in/{country}", "/jobs/in"]]) {
      const res = await handleRequest(mockContext(path, "ChatGPT-User/1.0"));
      expect(res.status).toBe(301);
      expect(res.headers.get("location")).toBe(location);
    }
  });

  it("jobs sitemap chunks stay small enough to generate reliably", () => {
    expect(SITEMAP_CHUNK).toBeLessThanOrEqual(5000);
  });

  it("llms.txt omits snapshot-fallback jobs instead of linking stale 410s", async () => {
    const stmt = { bind: () => stmt,
      first: async () => { throw new Error("D1 unavailable"); },
      all: async () => { throw new Error("D1 unavailable"); } };
    const env = { DB: { prepare: () => stmt,
      batch: async () => { throw new Error("D1 unavailable"); } } };
    const res = await llmsResponse(env as never, false);
    const body = await res.text();
    expect(res.status).toBe(200);
    expect(body).not.toContain("## Latest remote jobs");
  });
});

describe("sitemap index chunk regression (2026-12-29)", () => {
  it("lists every job chunk and never truncates to one on D1 error", async () => {
    const { jobSitemapChunks } = await import("../../functions/_middleware.js");
    let calls = 0;
    const env = { DB: { prepare: () => ({ first: async () => {
      calls++;
      if (calls < 3) throw new Error("D1 overloaded");
      return { n: 51813 };
    } }) } };
    await expect(jobSitemapChunks(env as never)).resolves.toBe(11);
    const failing = { DB: { prepare: () => ({ first: async () => { throw new Error("down"); } }) } };
    await expect(jobSitemapChunks(failing as never)).rejects.toThrow("down");
  });
  it("companies and statistics prerender for humans, unknown company not fabricated", async () => {
    const { readFileSync } = await import("node:fs");
    const mw = readFileSync("functions/_middleware.js", "utf8");
    expect(mw).not.toContain("jobSitemapChunks(env).catch(() => 1)");
    expect(mw).toContain('kind: "page", status: 200, prerender: true,\n      meta: buildMeta({ title: route.title');
    const companies = readFileSync("src/pages/Companies.tsx", "utf8");
    expect(companies).toContain("Company not found");
    expect(companies).toContain("Loading the live company directory");
    const compare = readFileSync("src/pages/Compare.tsx", "utf8");
    expect(compare).not.toContain("stats?.hiring_companies ?? 0");
  });
});

describe("companiesFromRows (2026-12-30 crawler 503 audit)", () => {
  it("counts primary rows per company with title/location filters, no extra D1 query", () => {
    const rows = [
      { company: "Acme", title: "Product Manager", location: "Canada", posted_at: "2026-12-20" },
      { company: "Acme", title: "Designer", location: "Canada", posted_at: "2026-12-21" },
      { company: "Beta", title: "Product Lead", location: "Germany", posted_at: "2026-12-19" },
    ];
    expect(companiesFromRows(rows as never, {})).toMatchObject([{ company: "Acme", n: 2 }, { company: "Beta", n: 1 }]);
    expect(companiesFromRows(rows as never, { titleAny: ["product"] })).toMatchObject([{ company: "Acme", n: 1 }, { company: "Beta", n: 1 }]);
    const mw = readFileSync("functions/_middleware.js", "utf8");
    expect(mw.split("if (salaryStated) where.push").length - 1).toBe(1); // only in listJobs, where it is a parameter
  });
});
