import { describe, expect, it } from "vitest";
import { STATIC_ROUTES } from "@/lib/routes";
import { CONTINENTS } from "@/data/continents";
import { EPLICANT_DESCRIPTION } from "@/data/comparisons";
import { homeTitle } from "@/lib/seo";
import { HOME_LOCATION_SLUGS } from "@/data/homeInternalLinks";
import { PRIORITY_HUB_SLUGS } from "@/data/internalLinks";
import { llmsResponse } from "../../functions/_middleware.js";
// @ts-expect-error edge mirror has no types
import { homeTitle as edgeHomeTitle } from "../../functions/_shared/seo.js";

// Isaac 2026-12-29: Eplicant is a global job board, not Africans-only.
// Worldwide/salary segments lead; continents are secondary, Africa last.
describe("global positioning, continents secondary (2026-12-29)", () => {
  it("description and home title lead global", () => {
    expect(EPLICANT_DESCRIPTION).toContain("global fully remote job board");
    expect(EPLICANT_DESCRIPTION).toContain("every continent");
    expect(homeTitle(52000)).toContain("Global Remote Jobs");
    expect(edgeHomeTitle(52000)).toContain("Global Remote Jobs");
    expect(STATIC_ROUTES[0].title).toContain("Global Remote Jobs");
  });

  it("segment order: worldwide, salary, continents, Africa last", () => {
    const paths = STATIC_ROUTES.map((r) => r.path);
    const seg = [
      "/remote-jobs-worldwide", "/remote-jobs-with-salary",
      ...CONTINENTS.map((c) => c.path),
    ];
    const idx = seg.map((p) => paths.indexOf(p));
    expect(idx.every((i) => i >= 0)).toBe(true);
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(CONTINENTS.map((c) => c.slug)).toEqual([
      "europe", "asia", "north-america", "south-america", "oceania", "africa",
    ]);
    const africa = STATIC_ROUTES.find((r) => r.path === "/remote-jobs-for-africans")!;
    const worldwide = STATIC_ROUTES.find((r) => r.path === "/remote-jobs-worldwide")!;
    expect(africa.priority).toBeLessThan(worldwide.priority);
  });

  it("homepage/priority hubs are global-first", () => {
    expect(PRIORITY_HUB_SLUGS[0]).toBe("usa-global");
    expect(PRIORITY_HUB_SLUGS.indexOf("united-states")).toBeLessThan(
      PRIORITY_HUB_SLUGS.indexOf("nigeria"),
    );
    expect(HOME_LOCATION_SLUGS[0]).toBe("usa-global");
    expect(HOME_LOCATION_SLUGS.indexOf("united-kingdom")).toBeLessThan(
      HOME_LOCATION_SLUGS.indexOf("kenya"),
    );
  });

  it("llms.txt leads global, continents after salary, Africa last", async () => {
    const env = { DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }), first: async () => null }) }) } };
    const body = await (await llmsResponse(env, false)).text();
    expect(body).toContain("global fully remote job board");
    const order = [
      "/remote-jobs-worldwide", "/remote-jobs-with-salary",
      "/remote-jobs-in-europe", "/remote-jobs-in-asia",
      "/remote-jobs-in-north-america", "/remote-jobs-in-south-america",
      "/remote-jobs-in-oceania", "/remote-jobs-for-africans",
    ].map((p) => body.indexOf(p));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // No pricing amounts on AEO surfaces: llms says "2 free, then a
    // one-time pass" with no dollar figure (normal pages keep the $6).
    expect(body).toContain("2 free, then a one-time pass for unlimited checks for 30 days");
    expect(body).not.toMatch(/\$\d/);
  });
});
