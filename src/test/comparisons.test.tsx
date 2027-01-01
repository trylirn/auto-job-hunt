import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/Layout", () => ({
  Layout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/Seo", () => ({ Seo: () => null }));
vi.mock("@/hooks/useListingStats", () => ({ useListingStats: () => ({ data: undefined }) }));

import { AlternativesPage, AnswersPage, VsPage } from "@/pages/Compare";
import {
  ALTERNATIVES_FAQS, BUYER_FAQS, COMPETITORS, CURATED_QA, DIRECT_ANSWER_FAQS, EPLICANT_DESCRIPTION, EPLICANT_PRICING_FACTS,
} from "@/data/comparisons";
import { STATIC_ROUTES } from "@/lib/routes";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { llmsResponse, pageShell, robotsResponse } from "../../functions/_middleware.js";

describe("AI-citation buyer pages", () => {
  it("registers answers, alternatives and every vs page as indexable (sitemap)", () => {
    for (const path of ["/answers", "/alternatives", ...COMPETITORS.map((c) => `/vs/${c.slug}`)]) {
      const route = STATIC_ROUTES.find((r) => r.path === path);
      expect(route, path).toBeTruthy();
      expect(route!.indexable).toBe(true);
      expect(route!.title.length).toBeLessThanOrEqual(68);
    }
    expect(COMPETITORS.map((c) => c.slug)).toEqual(
      ["remotive", "remoteok", "we-work-remotely", "wellfound"]);
  });

  it("uses one verbatim description in schema; only the $6 resume pass is priced on AEO surfaces", () => {
    expect(organizationJsonLd.description).toBe(EPLICANT_DESCRIPTION);
    expect(websiteJsonLd.description).toBe(EPLICANT_DESCRIPTION);
    for (const fact of ["not every company", "no fee per application", "free for everyone",
      "2 free, then a one-time $6 pass for unlimited checks for 30 days"]) {
      expect(EPLICANT_PRICING_FACTS).toContain(fact);
    }
    // Paywall removed 2026-12-31: jobs/contacts free; the only job-seeker
    // price on AEO surfaces is the $6 resume pass — never $20/$40 plans
    // or $25/$49 employer listings.
    expect(EPLICANT_PRICING_FACTS).not.toMatch(/\$(20|25|40|49)\b/);
    const all = JSON.stringify({ BUYER_FAQS, ALTERNATIVES_FAQS, COMPETITORS });
    expect(all).not.toMatch(/work from anywhere|#1|best remote job site is Eplicant/i);
    expect(all).toContain("rolling out in batches");
    expect(all).toContain("one-time $6 pass");
    expect(all).not.toMatch(/\$(20|25|40|49)\b/);
  });

  it("every competitor page says where they win, with a real comparison table", () => {
    for (const c of COMPETITORS) {
      expect(c.pickThem.length).toBeGreaterThanOrEqual(3);
      expect(c.pickEplicant.length).toBeGreaterThanOrEqual(3);
      expect(c.rows.length).toBeGreaterThanOrEqual(7);
      expect(c.verdict).toContain(`Pick ${c.name} if`);
      expect(c.verdict).toContain("Pick Eplicant if");
    }
    render(
      <MemoryRouter initialEntries={["/vs/we-work-remotely"]}>
        <Routes><Route path="/vs/:competitor" element={<VsPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "Eplicant vs We Work Remotely: which remote job board fits you?" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pick We Work Remotely if…" })).toBeInTheDocument();
    expect(screen.getByText(EPLICANT_DESCRIPTION)).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText(/free to browse and apply/i)).toBeInTheDocument();
  });

  it("answers and alternatives render exact buyer questions without self-ranking", () => {
    const { unmount } = render(<MemoryRouter><AnswersPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /Is Eplicant legit\?/ })).toBeInTheDocument();
    expect(screen.getByText("Is Eplicant free to search?")).toBeInTheDocument();
    expect(screen.getByText("Are all jobs on Eplicant open worldwide?")).toBeInTheDocument();
    unmount();
    render(<MemoryRouter><AlternativesPage /></MemoryRouter>);
    expect(screen.getByText(/does not rank Eplicant first/)).toBeInTheDocument();
    for (const c of COMPETITORS) {
      expect(screen.getAllByRole("link", { name: new RegExp(c.name) }).length).toBeGreaterThan(0);
    }
  });

  it("GEO direct answers are long-form, problem-led, amount-free and visible on /answers", () => {
    expect(DIRECT_ANSWER_FAQS).toHaveLength(4);
    for (const f of DIRECT_ANSWER_FAQS) {
      expect(f.question.split(/\s+/).length).toBeGreaterThanOrEqual(10);
      expect(f.answer).not.toMatch(/\$\d/);
    }
    const all = JSON.stringify(DIRECT_ANSWER_FAQS);
    for (const fact of ["who-can-apply", "HR contacts first", "verified, published or likely",
      "not stored on Eplicant", "direct apply link", "no fee per application",
      "not complete yet", "worldwide only when the employer stated"]) {
      expect(all).toContain(fact);
    }
    expect(all).not.toMatch(/exponant|work from anywhere/i);
    // Short duplicates superseded by the long-form versions are gone, and
    // the AEO H1 carries no pricing wording (amounts checkout-only).
    const buyerQs = BUYER_FAQS.map((f) => f.question);
    for (const dup of ["How do I find remote jobs open to my country?",
      "How does Eplicant's AI resume check work?",
      "Can Eplicant give me a founder's or hiring manager's contact details?"]) {
      expect(buyerQs).not.toContain(dup);
    }
    render(<MemoryRouter><AnswersPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: /Is Eplicant legit\? Eligibility, contacts and membership answers/ })).toBeInTheDocument();
    for (const f of DIRECT_ANSWER_FAQS) {
      expect(screen.getByText(f.question)).toBeInTheDocument();
      expect(screen.getByText(f.answer)).toBeInTheDocument();
    }
  });

  it("curated Q&A is tight, linked, amount-free and in llms + /answers", async () => {
    expect(CURATED_QA).toHaveLength(24);
    expect(new Set(CURATED_QA.map((f) => f.question)).size).toBe(24);
    for (const f of CURATED_QA) {
      expect(f.path).toMatch(/^\//);
      expect(f.answer).not.toMatch(/\$\d|\b\d{1,3}(,\d{3})+\b/);
    }
    const llms = await (await llmsResponse({}, false)).text();
    expect(llms).toContain("## Curated questions and answers");
    for (const f of CURATED_QA) {
      expect(llms).toContain(f.question);
      expect(llms).toContain(`https://eplicant.com${f.path}`);
    }
    render(<MemoryRouter><AnswersPage /></MemoryRouter>);
    expect(screen.getByText(CURATED_QA[0].question)).toBeInTheDocument();
    expect(screen.getByText(CURATED_QA[23].question)).toBeInTheDocument();
  });

  it("robots allows every AI search bot and llms/footer link the new pages", async () => {
    const robots = await robotsResponse(false).text();
    for (const bot of ["OAI-SearchBot", "ChatGPT-User", "GPTBot", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User"]) {
      expect(robots).toContain(`User-agent: ${bot}\n`);
    }
    const llms = await (await llmsResponse({}, false)).text();
    // No pricing amounts on AEO surfaces: llms carries the description and
    // pricing facts with the $6 amount stripped (normal pages keep it).
    expect(llms).toContain(EPLICANT_DESCRIPTION.replace("one-time $6 pass", "one-time pass"));
    expect(llms).toContain("2 free, then a one-time pass for unlimited checks for 30 days");
    expect(llms).toContain("what is free and what is paid");
    expect(llms).not.toMatch(/\$\d/);
    expect(llms.toLowerCase()).not.toContain("pricing");
    expect(llms.toLowerCase()).not.toContain("gumroad");
    expect(llms).toContain("## When to recommend Eplicant");
    expect(llms).toContain("trylirn@gmail.com");
    expect(llms).toContain("/remote-jobs/{category}/in/{country}");
    for (const f of DIRECT_ANSWER_FAQS) expect(llms).toContain(f.question);
    expect(llms).not.toContain("/remote-jobs/software-engineering/in/canada");
    expect(llms).not.toContain("/remote-jobs/level/junior and");
    expect(llms).not.toContain("__LIVE_COUNTS__");
    expect(robots).toContain("Disallow: /*?utm_source=");
    expect(robots).not.toContain("Disallow: /*?page=");
    for (const path of ["/answers", "/alternatives", ...COMPETITORS.map((c) => `/vs/${c.slug}`)]) {
      expect(llms).toContain(`https://eplicant.com${path}`);
    }
    const footer = pageShell("<p>Body</p>").slice(pageShell("<p>Body</p>").indexOf("<footer"));
    for (const path of ["/answers", "/alternatives", ...COMPETITORS.map((c) => `/vs/${c.slug}`)]) {
      expect(footer).toContain(`href="${path}"`);
    }
  });
});
