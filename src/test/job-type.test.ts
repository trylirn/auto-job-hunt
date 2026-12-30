import { describe, expect, it } from "vitest";
import { humanizeJobType } from "@/lib/jobType";
import { humanizeJobType as humanizeSsr } from "../../functions/_middleware.js";

describe("humanizeJobType", () => {
  it("turns raw ATS values into display labels in React and SSR", () => {
    for (const fn of [humanizeJobType, humanizeSsr]) {
      expect(fn("FullTime")).toBe("Full-time");
      expect(fn("PartTime")).toBe("Part-time");
      expect(fn("Full-time")).toBe("Full-time");
      expect(fn("Contractor")).toBe("Contract");
      expect(fn("Internship")).toBe("Internship");
      expect(fn(null)).toBe("");
      expect(fn("Seasonal")).toBe("Seasonal");
    }
  });
});
