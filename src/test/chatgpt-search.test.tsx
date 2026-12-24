import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  COMBO_MIN_JOBS, buildMeta, categoryCountTitle, comboHeading, comboPath,
  comboTitle, hubCountTitle, categoryHeading, hubCountHeading, hubPeopleIn,
  isIndexableCombo,
} from "@/lib/seo";
import { JobBrowser } from "@/components/JobBrowser";
// @ts-expect-error plain JS middleware module
import { comboCountsFromRows, comboEntries, indexableCombos, robotsResponse } from "../../functions/_middleware.js";

const DEC_2026 = new Date("2026-12-18T12:00:00Z");
const pm = { slug: "product-management", name: "Product management" };
const canada = { slug: "canada", name: "Canada" };
const worldwide = { slug: "usa-global", name: "Worldwide (Remote)" };

describe("exact-question titles (number + month)", () => {
  it("combo title carries live count, role, place and month, within 68 chars", () => {
    const t = comboTitle(348, pm, canada, DEC_2026);
    expect(t).toBe("348 Remote Product Manager Jobs — Canada, Dec 2026");
    expect(buildMeta({ title: t, description: "x", path: comboPath(pm.slug, canada.slug) }).title.length)
      .toBeLessThanOrEqual(68);
  });
  it("worldwide combo title/heading say open worldwide / anyone anywhere", () => {
    expect(comboTitle(42, pm, worldwide, DEC_2026)).toContain("Open Worldwide");
    expect(comboHeading(42, pm, worldwide)).toBe("42 remote product manager jobs open to anyone, anywhere");
  });
  it("heading is the exact question a person asks", () => {
    expect(comboHeading(348, pm, canada)).toBe("348 remote product manager jobs open to people in Canada");
    expect(comboHeading(9, pm, { slug: "united-states", name: "United States" }))
      .toContain("people in the United States");
  });
  it("category and country hub titles carry count + month", () => {
    expect(categoryCountTitle(1234, pm, DEC_2026)).toBe("1,234 Remote Product Manager Jobs — Dec 2026");
    expect(hubCountTitle(567, canada, DEC_2026)).toBe("567 Remote Jobs — Canada, Dec 2026");
  });
  it("category and country H1s are count-first exact questions", () => {
    expect(categoryHeading(1234, pm)).toBe("1,234 remote product manager jobs hiring now");
    expect(hubCountHeading(567, canada)).toBe("567 remote jobs open to people in Canada");
    expect(hubCountHeading(42, worldwide)).toBe("42 remote jobs open to anyone, anywhere");
  });
  it("worst-case combo title still fits", () => {
    const t = comboTitle(12345, { slug: "software-engineering", name: "Software engineering" },
      { slug: "united-kingdom", name: "United Kingdom" }, DEC_2026);
    expect(buildMeta({ title: t, description: "x", path: "/x" }).title.length).toBeLessThanOrEqual(68);
  });
});

describe("combo counting + thin threshold", () => {
  const rows = [
    ...Array.from({ length: COMBO_MIN_JOBS }, (_, i) => ({ title: `Product Manager ${i}`, location: "Remote - Canada" })),
    ...Array.from({ length: 3 }, (_, i) => ({ title: `Product Manager x${i}`, location: "Remote - Germany" })),
    { title: "Software Engineer", location: "Remote, Global" },
    { title: "Software Engineer", location: "Europe" },
    { title: "Chef", location: "Remote - Canada" },
  ];
  it("counts category x country, worldwide separate, regions excluded", () => {
    const counts = comboCountsFromRows(rows);
    expect(counts.get("product-management|canada")).toBe(COMBO_MIN_JOBS);
    expect(counts.get("product-management|germany")).toBe(3);
    expect(counts.get("software-engineering|usa-global")).toBe(1);
    expect(counts.get("software-engineering|europe")).toBeUndefined();
  });
  it("only combos at COMBO_MIN_JOBS+ are indexable/linked/sitemapped", () => {
    const combos = indexableCombos(comboCountsFromRows(rows), { limit: 50 });
    expect(combos).toHaveLength(1);
    expect(combos[0].n).toBeGreaterThanOrEqual(COMBO_MIN_JOBS);
    expect(combos[0].hub.slug).toBe("canada");
  });
  it("comboEntries sitemaps only indexable combos", async () => {
    const env = { DB: { prepare: () => ({ all: async () => ({ results: rows }) }) } };
    const entries = await comboEntries(env);
    expect(entries).toEqual([
      { loc: "https://eplicant.com/remote-jobs/product-management/in/canada" },
    ]);
  });
});

describe("robots for ChatGPT search", () => {
  it("explicitly allows OAI-SearchBot, GPTBot and ChatGPT-User", async () => {
    const body = await robotsResponse(false).text();
    for (const bot of ["OAI-SearchBot", "GPTBot", "ChatGPT-User", "Claude-SearchBot"]) {
      expect(body).toContain(`User-agent: ${bot}\nAllow: /`);
    }
    expect(body).toContain("Sitemap: https://eplicant.com/sitemap-categories.xml");
    for (const param of ["level", "skill", "title", "city", "eligibility", "keyword", "cursor"]) {
      expect(body).toContain(`Disallow: /*?${param}=`);
    }
  });
});

describe("location / eligibility filter (URL param -> API)", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  async function renderBrowser(entry: string) {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ jobs: [], totalCount: 0, totalPages: 1 }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[entry]}>
          <JobBrowser />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    return fetchMock.mock.calls.map((c) => String(c[0]));
  }

  it("?where=canada selects Canada and sends location=Canada to the API", async () => {
    const urls = await renderBrowser("/?where=canada");
    expect(screen.getByLabelText(/who can apply/i)).toHaveValue("canada");
    expect(urls.some((u) => u.includes("location=Canada"))).toBe(true);
  });
  it("?where=europe filters by region", async () => {
    const urls = await renderBrowser("/?where=europe");
    expect(screen.getByLabelText(/who can apply/i)).toHaveValue("europe");
    expect(urls.some((u) => u.includes("location=Europe"))).toBe(true);
  });
  it("?where=worldwide stays backwards compatible (location=Global)", async () => {
    const urls = await renderBrowser("/?where=worldwide");
    expect(screen.getByLabelText(/who can apply/i)).toHaveValue("usa-global");
    expect(urls.some((u) => u.includes("location=Global"))).toBe(true);
  });
  it("?location=Canada alias also works", async () => {
    const urls = await renderBrowser("/?location=Canada");
    expect(screen.getByLabelText(/who can apply/i)).toHaveValue("canada");
    expect(urls.some((u) => u.includes("location=Canada"))).toBe(true);
  });
  it("select offers worldwide, countries and regions with a mobile-size target", async () => {
    await renderBrowser("/");
    const select = screen.getByLabelText(/who can apply/i);
    expect(select.className).toContain("h-11");
    expect(screen.getByRole("option", { name: "Open worldwide" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Canada" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Europe" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Nigeria" })).toBeInTheDocument();
  });
});

describe("React internal-link gating + worldwide phrasing", () => {
  it("combo links gate at COMBO_MIN_JOBS, unknown counts closed", () => {
    const counts = { "product-management|canada": COMBO_MIN_JOBS, "design|canada": COMBO_MIN_JOBS - 1 };
    expect(isIndexableCombo(counts, "product-management", "canada")).toBe(true);
    expect(isIndexableCombo(counts, "design", "canada")).toBe(false);
    expect(isIndexableCombo(counts, "sales", "canada")).toBe(false);
    expect(isIndexableCombo(undefined, "product-management", "canada")).toBe(false);
  });
  it("never says people in worldwide", () => {
    expect(hubPeopleIn(worldwide)).toBe("anyone, anywhere");
    expect(hubPeopleIn(canada)).toBe("people in Canada");
  });
});
