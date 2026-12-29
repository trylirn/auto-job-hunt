import { describe, expect, it } from "vitest";
import { curatedCombos, handleRequest, moneyHubLinks, moneyHubLinksHtml } from "../../functions/_middleware.js";
import {
  ENTRY_LEVEL_PATH as SSR_ENTRY,
  HOME_LOCATION_SLUGS as SSR_HOME_LOCATIONS,
  PRIORITY_COMBOS as SSR_COMBOS,
  PRIORITY_HUB_SLUGS as SSR_HUBS,
} from "../../functions/_shared/seo-data.js";
import { ENTRY_LEVEL_PATH, PRIORITY_COMBOS, PRIORITY_HUB_SLUGS } from "@/data/internalLinks";
import { HOME_LOCATION_SLUGS } from "@/data/homeInternalLinks";

const hubCounts = new Map([
  ["usa-global", 5000], ["united-states", 9000], ["united-kingdom", 2000],
  ["canada", 900], ["germany", 700], ["india", 1500], ["philippines", 400],
  ["nigeria", 800], ["kenya", 300], ["south-africa", 250], ["pakistan", 5], // thin: gated out
]);
const comboMap = new Map([
  ["customer-support|usa-global", 900],
  ["data|usa-global", 3], // thin combo: gated out
  ["software-engineering|usa-global", 2000],
  ["customer-support|nigeria", 120],
  ["software-engineering|united-states", 5000],
]);
const levelSkillMap = new Map([["level:entry-level", 700]]);

describe("curated internal links (2026-12-28)", () => {
  it("generated SSR data matches the React source data", () => {
    expect(SSR_HUBS).toEqual([...PRIORITY_HUB_SLUGS]);
    expect(SSR_COMBOS).toEqual(JSON.parse(JSON.stringify(PRIORITY_COMBOS)));
    expect(SSR_ENTRY).toBe(ENTRY_LEVEL_PATH);
    expect(SSR_HOME_LOCATIONS).toEqual([...HOME_LOCATION_SLUGS]);
    expect(HOME_LOCATION_SLUGS.slice(0, PRIORITY_HUB_SLUGS.length)).toEqual([...PRIORITY_HUB_SLUGS]);
  });

  it("money hub links gate thin hubs/combos and stay curated", () => {
    const links = moneyHubLinks({ hubCounts, comboMap, levelSkillMap, seed: "home", maxCombos: 4 });
    const hrefs = links.map((l) => l.href);
    expect(hrefs).toContain("/jobs/in/usa-global");
    expect(hrefs).toContain("/jobs/in/united-states");
    expect(hrefs).toContain("/jobs/in/nigeria");
    expect(hrefs).toContain("/jobs/in/philippines");
    expect(hrefs).not.toContain("/jobs/in/pakistan"); // 5 < HUB_MIN_JOBS
    // Global first: worldwide/US/UK lead, Nigeria is a secondary segment.
    expect(hrefs.indexOf("/jobs/in/usa-global")).toBeLessThan(hrefs.indexOf("/jobs/in/nigeria"));
    expect(hrefs.indexOf("/jobs/in/united-states")).toBeLessThan(hrefs.indexOf("/jobs/in/nigeria"));
    expect(hrefs).toContain(ENTRY_LEVEL_PATH);
    expect(hrefs).toContain("/companies");
    expect(hrefs).toContain("/remote-jobs/customer-support/in/usa-global");
    expect(hrefs).not.toContain("/remote-jobs/data/in/usa-global"); // 3 < COMBO_MIN_JOBS
    expect(links.length).toBeLessThanOrEqual(15);
    const anchors = links.map((l) => l.anchor).join(" | ");
    expect(anchors).toMatch(/Nigeria/);
    expect(anchors).toMatch(/worldwide/i);
    expect(anchors).not.toMatch(/work from anywhere|\$\d|pricing/i);
  });

  it("excludes the current hub and varies anchors by seed", () => {
    const links = moneyHubLinks({
      hubCounts, comboMap, levelSkillMap, seed: "country:nigeria",
      excludeHub: "nigeria", comboHubSlug: "nigeria", maxCombos: 3,
    });
    expect(links.map((l) => l.href)).not.toContain("/jobs/in/nigeria");
    expect(links.map((l) => l.href)).toContain("/remote-jobs/customer-support/in/nigeria");
    const a = moneyHubLinks({ hubCounts, comboMap, levelSkillMap, seed: "home" });
    const b = moneyHubLinks({ hubCounts, comboMap, levelSkillMap, seed: "guide:x" });
    expect(a.map((l) => l.anchor)).not.toEqual(b.map((l) => l.anchor));
  });

  it("curated combos put priority combos before bigger US combos, capped", () => {
    const combos = curatedCombos(comboMap, { limit: 3 });
    expect(combos[0].cat.slug).toBe("customer-support");
    expect(combos[0].hub.slug).toBe("usa-global");
    expect(combos.map((c) => `${c.cat.slug}|${c.hub.slug}`)).toContain("customer-support|nigeria");
    expect(combos).toHaveLength(3);
    const excluded = curatedCombos(comboMap, { limit: 12, exclude: "customer-support|usa-global" });
    expect(excluded.map((c) => `${c.cat.slug}|${c.hub.slug}`))
      .not.toContain("customer-support|usa-global");
  });

  it("renders a headed contextual block, not footer spam", () => {
    const html = moneyHubLinksHtml(
      { hubCounts, comboMap, levelSkillMap, seed: "blog", maxCombos: 4 },
      "Live remote jobs, by who can apply",
    );
    expect(html).toContain("<h2>Live remote jobs, by who can apply</h2>");
    expect(html).toContain('href="/jobs/in/nigeria"');
    expect((html.match(/<a href=/g) ?? []).length).toBeLessThanOrEqual(15);
  });
});

/* Bot-prerender integration: rows make Nigeria/worldwide/entry hubs and
 * the support x Nigeria + data x worldwide combos indexable. */
const shell = `<!doctype html><html><head><!--seo-head--><title>Generic</title><!--/seo-head--></head><body><div id="root"></div></body></html>`;
function mockContext(path: string) {
  const mk = (title: string, location: string, n: number) =>
    Array.from({ length: n }, (_, i) => ({
      id: `${title}-${i}`, slug: `job-${title}-${i}-abcd1234`, title,
      company: "Acme", location, salary: null, posted_at: "2026-12-24",
    }));
  const rows = [
    ...mk("Customer Support Specialist", "Nigeria", 30),
    ...mk("Data Analyst", "Global", 30),
    ...mk("Entry Level Designer", "Kenya", 30),
  ];
  const statement = (sql: string) => ({
    sql,
    bind: () => statement(sql),
    async first() {
      if (sql.includes("COUNT(*)")) return { n: 90, jobs: 90 };
      return null;
    },
    async all() {
      if (sql.includes("SELECT title, location")) return { results: rows };
      if (sql.includes("GROUP BY company")) return { results: [{ company: "Acme", n: 90 }] };
      return { results: rows.slice(0, 2) };
    },
  });
  const env = {
    DB: {
      prepare: (sql: string) => statement(sql),
      batch: async (stmts: ReturnType<typeof statement>[]) =>
        Promise.all(stmts.map(async (s) => ({
          results: s.sql.includes("COUNT(*)") ? [{ n: 90 }] : (await s.all()).results,
        }))),
    },
    ASSETS: { fetch: async () => new Response(shell, { headers: { "content-type": "text/html" } }) },
  };
  return {
    request: new Request(`https://eplicant.com${path}`, { headers: { "user-agent": "Googlebot/2.1" } }),
    env,
    next: async () => new Response(shell),
    waitUntil: () => {},
  } as never;
}

describe("contextual links in bot prerender", () => {
  it("homepage links priority hubs, entry-level and top combos contextually", async () => {
    const html = await (await handleRequest(mockContext("/"))).text();
    expect(html).toContain("Start where you can actually apply");
    expect(html).toContain('href="/jobs/in/nigeria"');
    expect(html).toMatch(/Remote jobs (in|open to people in) Nigeria|Fully remote jobs you can do from Nigeria/);
    expect(html).toContain(`href="${ENTRY_LEVEL_PATH}"`);
    expect(html).toContain('href="/remote-jobs/data/in/usa-global"');
    expect(html).toContain("Remote data jobs open worldwide");
  });

  it("country hub links its own combos and peer money hubs", async () => {
    const html = await (await handleRequest(mockContext("/jobs/in/nigeria"))).text();
    expect(html).toContain('href="/remote-jobs/customer-support/in/nigeria"');
    expect(html).toContain("Remote customer support jobs in Nigeria");
    expect(html).toContain("Also open to you");
    expect(html).toContain('href="/jobs/in/usa-global"');
  });

  it("guide and companies pages link money hubs", async () => {
    const guide = await (await handleRequest(mockContext("/guides/remote-cv-guide"))).text();
    expect(guide).toContain("Put it into practice: live remote jobs");
    expect(guide).toContain('href="/jobs/in/nigeria"');
    const companies = await (await handleRequest(mockContext("/companies"))).text();
    expect(companies).toContain("Hiring, by who can apply");
    expect(companies).toContain('href="/jobs/in/usa-global"');
  });
});
