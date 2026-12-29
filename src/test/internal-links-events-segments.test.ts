import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS middleware module
import { eventsPage, pageShell } from "../../functions/_middleware.js";

const SEGMENTS = [
  "/remote-jobs-worldwide",
  "/remote-jobs-with-salary",
  "/remote-jobs-in-europe",
  "/remote-jobs-in-asia",
  "/remote-jobs-in-north-america",
  "/remote-jobs-in-south-america",
  "/remote-jobs-in-oceania",
  "/remote-jobs-for-africans",
];

describe("internal linking: events & segments (2026-12-29)", () => {
  it("SSR shell footer links every segment and events", () => {
    const html = pageShell("<main>x</main>");
    for (const href of [...SEGMENTS, "/events", "/statistics", "/write-for-us"]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it("events page links back to money pages with no pricing amount", () => {
    const { bodyHtml } = eventsPage("2026-12-29");
    for (const href of ["/remote-jobs-worldwide", "/remote-jobs-with-salary", "/companies", "/jobs/in", "/submit", "/pricing"]) {
      expect(bodyHtml).toContain(`href="${href}"`);
    }
    expect(bodyHtml).not.toMatch(/\$\d/);
  });

  it("React footer, homepage and jobs index link the segments", () => {
    const footer = readFileSync("src/components/Footer.tsx", "utf8");
    const home = readFileSync("src/data/homeInternalLinks.ts", "utf8");
    const jobsIndex = readFileSync("src/pages/JobsIndex.tsx", "utf8");
    expect(jobsIndex).toContain("HOME_SEGMENT_LINKS");
    for (const href of SEGMENTS) {
      expect(footer).toContain(`"${href}"`);
      expect(home).toContain(`"${href}"`);
    }
    expect(home).toContain('"/events"');
  });

  it("static llms fallback lists events and statistics, no pricing", () => {
    for (const f of ["public/llms.txt", "public/llm.txt"]) {
      const txt = readFileSync(f, "utf8");
      expect(txt).toContain("https://eplicant.com/events");
      expect(txt).toContain("https://eplicant.com/statistics");
      expect(txt).not.toMatch(/\$\d/);
    }
  });
});
