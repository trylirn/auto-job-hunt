import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

const seoProps = vi.hoisted(() => ({ current: null as null | { jsonLd?: unknown[] } }));

vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({
  Seo: (props: { jsonLd?: unknown[] }) => {
    seoProps.current = props;
    return null;
  },
}));

import GuidePage from "@/pages/Guide";
import { GUIDES } from "@/data/guides";
import { handleRequest } from "../../functions/_middleware.js";
import { GUIDES as SSR_GUIDES } from "../../functions/_shared/seo-data.js";

const STRONG = ["remote-job-interview-tips", "remote-salary-guide"];

describe("guide AIO data (takeaways, FAQs, updated)", () => {
  it("covers all 7 guides with takeaways, FAQs and a valid updated date", () => {
    expect(GUIDES).toHaveLength(7);
    for (const guide of GUIDES) {
      expect(guide.takeaways.length, guide.slug).toBeGreaterThanOrEqual(5);
      expect(guide.faqs.length, guide.slug).toBeGreaterThanOrEqual(5);
      expect(guide.updated, guide.slug).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      const parsed = Date.parse(`${guide.updated}T00:00:00Z`);
      expect(Number.isNaN(parsed), guide.slug).toBe(false);
      expect(parsed, guide.slug).toBeLessThanOrEqual(Date.now() + 86_400_000);
      const questions = guide.faqs.map((f) => f.question);
      expect(new Set(questions).size, guide.slug).toBe(questions.length);
      for (const faq of guide.faqs) {
        expect(faq.question.endsWith("?"), faq.question).toBe(true);
        expect(faq.answer.length, faq.question).toBeGreaterThan(120);
      }
      for (const takeaway of guide.takeaways) {
        expect(takeaway.length, guide.slug).toBeGreaterThan(40);
      }
    }
  });

  it("interview and salary guides are the strongest (6 takeaways, 6 FAQs)", () => {
    for (const slug of STRONG) {
      const guide = GUIDES.find((g) => g.slug === slug)!;
      expect(guide.takeaways.length, slug).toBeGreaterThanOrEqual(6);
      expect(guide.faqs.length, slug).toBeGreaterThanOrEqual(6);
    }
  });

  it("keeps pricing amounts and overclaims out of takeaways and FAQs", () => {
    const text = JSON.stringify(GUIDES.map((g) => ({ t: g.takeaways, f: g.faqs })));
    expect(text).not.toMatch(/[$£€]\s?\d/);
    expect(text).not.toMatch(/\b\d[\d,.]*\s?(dollars|pounds|euros|USD|GBP|EUR)\b/i);
    expect(text).not.toMatch(/work from anywhere|guaranteed|#1\b/i);
  });

  it("generated SSR guide data matches the React source data", () => {
    expect(SSR_GUIDES).toEqual(JSON.parse(JSON.stringify(GUIDES)));
  });
});

describe("guide page (React)", () => {
  it.each(GUIDES.map((g) => g.slug))(
    "renders Key takeaways, visible FAQs, updated date and FAQPage+dateModified schema for %s",
    (slug) => {
      const guide = GUIDES.find((g) => g.slug === slug)!;
      seoProps.current = null;
      const { container } = render(
        <MemoryRouter initialEntries={[`/guides/${slug}`]}>
          <Routes><Route path="/guides/:slug" element={<GuidePage />} /></Routes>
        </MemoryRouter>,
      );
      expect(screen.getByRole("heading", { name: "Key takeaways" })).toBeInTheDocument();
      for (const takeaway of guide.takeaways) {
        expect(screen.getByText(takeaway)).toBeInTheDocument();
      }
      expect(screen.getByRole("heading", { name: "Frequently asked questions" })).toBeInTheDocument();
      for (const faq of guide.faqs) {
        expect(screen.getByRole("heading", { name: faq.question })).toBeInTheDocument();
        expect(screen.getByText(faq.answer)).toBeInTheDocument();
      }
      const time = container.querySelector(`time[dateTime="${guide.updated}"]`);
      expect(time).toBeTruthy();
      expect(time!.textContent).toContain(guide.updated.slice(0, 4));

      const jsonLd = (seoProps.current?.jsonLd ?? []) as Record<string, unknown>[];
      const article = jsonLd.find((entry) => entry["@type"] === "Article");
      expect(article?.dateModified).toBe(guide.updated);
      const faqPage = jsonLd.find((entry) => entry["@type"] === "FAQPage") as
        | { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }
        | undefined;
      expect(faqPage?.mainEntity.map((q) => q.name)).toEqual(guide.faqs.map((f) => f.question));
      expect(faqPage?.mainEntity.map((q) => q.acceptedAnswer.text)).toEqual(
        guide.faqs.map((f) => f.answer),
      );
    },
  );
});

describe("guide SSR (middleware)", () => {
  const shell =
    '<!doctype html><html><head><!--seo-head--><title>shell</title><!--/seo-head--></head>' +
    '<body><div id="root"></div></body></html>';

  it.each(GUIDES.map((g) => g.slug))(
    "serves takeaways, FAQs, updated date and FAQPage+dateModified schema for %s",
    async (slug) => {
      const guide = GUIDES.find((g) => g.slug === slug)!;
      const res = await handleRequest({
        request: new Request(`https://eplicant.com/guides/${slug}`, {
          headers: { "user-agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" },
        }),
        env: {},
        next: async () =>
          new Response(shell, { headers: { "content-type": "text/html; charset=utf-8" } }),
      });
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain("<h2>Key takeaways</h2>");
      expect(html).toContain("<h2>Frequently asked questions</h2>");
      expect(html).toContain(`<time datetime="${guide.updated}">`);
      expect(html).toContain("Updated <time");
      // Visible FAQ questions (HTML-escaped where needed) match the schema set.
      for (const faq of guide.faqs) {
        expect(html).toContain(faq.question.replace(/"/g, "&quot;"));
      }
      const scripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => JSON.parse(m[1]));
      const article = scripts.find((entry) => entry["@type"] === "Article");
      expect(article?.dateModified).toBe(guide.updated);
      const faqPage = scripts.find((entry) => entry["@type"] === "FAQPage");
      expect(faqPage?.mainEntity.map((q: { name: string }) => q.name)).toEqual(
        guide.faqs.map((f) => f.question),
      );
      expect(faqPage?.mainEntity.map((q: { acceptedAnswer: { text: string } }) => q.acceptedAnswer.text)).toEqual(
        guide.faqs.map((f) => f.answer),
      );
    },
  );
});
