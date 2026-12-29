import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STATIC_ROUTES } from "@/lib/routes";
import { WRITE_FOR_US } from "@/data/writeForUs";
import { llmsResponse, pageShell, writeForUsPage } from "../../functions/_middleware.js";

const read = (p: string) => readFileSync(p, "utf8"); // cwd = repo root, as in other tests

describe("/write-for-us guest-post page (2026-12-29)", () => {
  it("registers indexable (so sitemap-pages includes it) with no pricing", () => {
    const route = STATIC_ROUTES.find((r) => r.path === "/write-for-us");
    expect(route).toBeTruthy();
    expect(route!.indexable).toBe(true);
    expect(`${route!.title} ${route!.description}`).not.toMatch(/\$\d|pricing/i);
    // sitemap-pages is built from indexable STATIC_ROUTES in the middleware.
    expect(read("functions/_middleware.js")).toContain(
      "STATIC_ROUTES.filter((r) => r.indexable"
    );
    // Generated edge data carries the same route + shared copy.
    const seoData = read("functions/_shared/seo-data.js");
    expect(seoData).toContain('"/write-for-us"');
    expect(seoData).toContain("WRITE_FOR_US");
  });

  it("is four short check/x cards (2x2) with the same policy, no long sections", () => {
    expect(WRITE_FOR_US.cards.map((c) => c.title)).toEqual([
      "Topics we want", "What we don't accept", "Guidelines", "What you get",
    ]);
    expect(WRITE_FOR_US.cards.map((c) => c.marker)).toEqual(["check", "x", "check", "check"]);
    // Short bullets only, site-specific remote-work/hiring topics.
    for (const card of WRITE_FOR_US.cards) {
      expect(card.items.length).toBeGreaterThanOrEqual(5);
      for (const item of card.items) expect(item.length).toBeLessThanOrEqual(90);
    }
    const topics = WRITE_FOR_US.cards[0].items.join(" ");
    expect(topics).toMatch(/Remote work in practice/);
    expect(topics).toMatch(/Hiring remote people/);
    expect(topics).toMatch(/eligibility/);
    // Form categories unchanged.
    expect(WRITE_FOR_US.topicCategories).toEqual([
      "Remote work in practice", "Hiring remote people",
      "The remote job search", "Distributed teams and culture",
    ]);
    const all = JSON.stringify(WRITE_FOR_US);
    expect(all).toContain("1,200 to 2,500 words");
    expect(all).toContain("Original and unpublished");
    expect(all).toContain("primary sources");
    expect(all).toMatch(/Undisclosed paid placements/i);
    expect(all).toMatch(/quality reciprocal link back is expected/i);
    expect(WRITE_FOR_US.submissionTypes).toEqual([
      { value: "sponsored", label: "Sponsored article / paid link placement" },
      { value: "free", label: "Free guest post" },
    ]);
    expect(all).not.toMatch(/\$\d/);
  });

  it("offers byline, bio and one relevant bio link; pitch goes to the public email", () => {
    const gets = WRITE_FOR_US.cards[3].items.join(" ");
    expect(gets).toMatch(/byline/i);
    expect(gets).toMatch(/bio/i);
    expect(gets).toMatch(/One relevant link in your bio/);
    expect(WRITE_FOR_US.email).toBe("trylirn@gmail.com");
    const { bodyHtml } = writeForUsPage();
    // Actual submission form (not email-only), email kept as fallback.
    expect(bodyHtml).toContain('<form method="post" action="/api/write-for-us/pitch"');
    expect(bodyHtml).toContain('href="mailto:trylirn@gmail.com?subject=');
    expect(bodyHtml).toContain(">trylirn@gmail.com</a>");
  });

  it("FAQ answers free/sponsored types, reciprocal link, editing and timeline", () => {
    const byQ = Object.fromEntries(WRITE_FOR_US.faqs.map((f) => [f.question, f.answer]));
    expect(byQ["Do you pay guest contributors?"]).toMatch(/unpaid/i);
    expect(byQ["Do you pay guest contributors?"]).toMatch(/reciprocal link/i);
    const sponsored = byQ["Can I pay for a sponsored article or a link placement?"];
    expect(sponsored).toMatch(/considered/i);
    expect(sponsored).toMatch(/disclosed/i);
    expect(sponsored).toMatch(/never guarantees ranking/i);
    expect(sponsored).not.toMatch(/\$\d/);
    expect(byQ["What reciprocal link is expected for a free guest post?"]).toMatch(/reciprocal link URL/i);
    expect(byQ["How much editing will my article get?"]).toMatch(/edit/i);
    expect(byQ["How long until I hear back, and when would it publish?"]).toMatch(/ten working days/);
    expect(byQ["How long until I hear back, and when would it publish?"]).toMatch(/two to four weeks/);
  });

  it("prerender emits WebPage + FAQPage schema and the full policy body", () => {
    const page = writeForUsPage();
    const types = page.jsonLd.map((b: { "@type": string }) => b["@type"]);
    expect(types).toContain("WebPage");
    expect(types).toContain("FAQPage");
    const faq = page.jsonLd.find((b: { "@type": string }) => b["@type"] === "FAQPage");
    expect(faq.mainEntity).toHaveLength(WRITE_FOR_US.faqs.length);
    for (const needle of [
      "Write for Eplicant", "Topics we want", "What we don&#39;t accept",
      "Guidelines", "What you get", "Send your pitch", "Frequently asked questions",
    ]) {
      expect(page.bodyHtml).toContain(needle);
    }
    expect(page.bodyHtml).not.toMatch(/\$\d|pricing/i);
    expect(page.bodyHtml).toContain("✓ Remote work in practice");
    expect(page.bodyHtml).toContain("✕ Undisclosed paid placements");
    expect(page.bodyHtml).toContain("✓ Free guest post: a quality reciprocal link back is expected");
    expect(page.bodyHtml).toContain('name="submission_type"');
    expect(page.bodyHtml).toContain("Sponsored article / paid link placement");
    expect(page.bodyHtml).toContain('name="reciprocal_link_url"');
    expect(page.bodyHtml).not.toContain("Pitches we would read");
    expect(page.bodyHtml).not.toContain("A pitch that gets read includes");
    // Bot footer/nav shell links the page too.
    expect(pageShell("<p>x</p>")).toContain('href="/write-for-us"'); // SSR footer Company nav kept
    expect(read("functions/_middleware.js")).toContain("prerender: true, meta: page.meta"); // human direct load not blank shell
  });

  it("React page mirrors schema/sections; footer and blog link to it, header does not", () => {
    const page = read("src/pages/WriteForUs.tsx");
    expect(page).toContain('"@type": "WebPage"');
    expect(page).toContain("faqJsonLd(WRITE_FOR_US.faqs)");
    expect(page).toContain("grid gap-4 sm:grid-cols-2");
    expect(page).toContain("WRITE_FOR_US.cards.map");
    expect(page).toContain('import { Check, X } from "lucide-react"');
    expect(read("src/App.tsx")).toContain('path="/write-for-us"');
    expect(read("src/components/Footer.tsx")).toContain('to: "/write-for-us"');
    expect(read("src/components/Header.tsx")).not.toContain('"/write-for-us"'); // Isaac 2026-12-29: header/nav only removed, page+footer+sitemap kept
    expect(read("src/pages/Blog.tsx")).toContain('to="/write-for-us"');
    expect(read("functions/_middleware.js")).toContain('href="/write-for-us">See topics');
  });

  it("llms.txt (dynamic + static fallback) links it without pricing on that line", async () => {
    const res = await llmsResponse({}, false);
    const text = await res.text();
    const line = text.split("\n").find((l: string) => l.includes("/write-for-us"));
    expect(line).toBeTruthy();
    expect(line).toMatch(/Sponsored article \/ paid link placement/);
    expect(line).toMatch(/free guest post \(quality reciprocal link back expected\)/);
    expect(line).not.toMatch(/\$\d/);
    expect(read("public/llms.txt")).toContain("https://eplicant.com/write-for-us");
    expect(read("public/llm.txt")).toContain("https://eplicant.com/write-for-us");
  });
});
