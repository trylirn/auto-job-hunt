import { describe, expect, it } from "vitest";
import { STATIC_ROUTES } from "@/lib/routes";
import { STATISTICS_FAQS, llmsResponse, robotsResponse } from "../../functions/_middleware.js";

describe("statistics/data page (2026-12-29)", () => {
  it("registers /statistics indexable with no pricing in title/description", () => {
    const route = STATIC_ROUTES.find((r) => r.path === "/statistics");
    expect(route).toBeTruthy();
    expect(route!.indexable).toBe(true);
    expect(`${route!.title} ${route!.description}`).not.toMatch(/\$\d|pricing/i);
  });

  it("FAQs state methodology, citation and no worldwide overclaim", () => {
    const all = JSON.stringify(STATISTICS_FAQS);
    expect(all).toContain("explicitly said anyone, anywhere");
    expect(all).toContain("counted once");
    expect(all).toContain("https://eplicant.com/statistics");
    expect(all).not.toMatch(/\$\d/);
  });

  it("llms.txt links the statistics page without pricing on that line", async () => {
    const res = await llmsResponse({}, false);
    const text = await res.text();
    const line = text.split("\n").find((l: string) => l.includes("/statistics"));
    expect(line).toBeTruthy();
    expect(line).not.toMatch(/\$\d/);
  });

  it("robots.txt allows AI answer/search/training bots", async () => {
    const res = robotsResponse(false);
    const text = await res.text();
    for (const bot of ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "PerplexityBot", "GPTBot", "ClaudeBot", "Google-Extended"]) {
      expect(text).toContain(`User-agent: ${bot}`);
    }
    expect(text).toContain("Allow: /");
    expect(text).not.toMatch(/Disallow: \/statistics/);
  });
});
