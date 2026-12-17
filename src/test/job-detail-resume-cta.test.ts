import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/pages/JobDetail.tsx", "utf8");

describe("Resume check card placement on job pages", () => {
  it("renders once, at the top above the header/apply button and description", () => {
    const usages = source.match(/<ResumeCheckCta/g) ?? [];
    expect(usages).toHaveLength(1);

    const cta = source.indexOf("<ResumeCheckCta");
    const header = source.indexOf("<header");
    const apply = source.indexOf("<ApplyButton");
    const description = source.indexOf("dangerouslySetInnerHTML");
    expect(cta).toBeGreaterThan(-1);
    expect(cta).toBeLessThan(header);
    expect(cta).toBeLessThan(apply);
    expect(cta).toBeLessThan(description);
  });

  it("is not hidden on mobile or desktop", () => {
    const before = source.slice(Math.max(0, source.indexOf("<ResumeCheckCta") - 200), source.indexOf("<ResumeCheckCta"));
    expect(before).not.toContain("lg:hidden");
    expect(before).not.toContain("hidden lg:block");
  });
});
