import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const header = readFileSync("src/components/Header.tsx", "utf8");
const profile = readFileSync("src/components/ProfileMenu.tsx", "utf8");

describe("header spacing (Isaac 2026-12-29: all too close)", () => {
  it("uses a wider header bar with breathing room between groups", () => {
    expect(header).toContain("max-w-[1320px]");
    expect(header).toContain("xl:gap-8");
    expect(header).toContain("xl:gap-2");
    expect(header).toContain("sm:gap-3 xl:gap-3.5");
    expect(profile).toContain("gap-2.5 xl:gap-3.5");
  });

  it("keeps the inline nav off crowded tablet widths", () => {
    expect(header).toContain("hidden items-center gap-1 xl:flex");
    expect(header).toContain('matchMedia("(min-width: 1280px)")');
    expect(header).not.toContain("md:flex");
    expect(profile).not.toContain("md:inline-flex");
    expect(profile).toContain("xl:inline-flex");
  });
});
