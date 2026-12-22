import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS edge module
import { computeBenchmarks, familySalaryHtml, salaryTableHtml } from "../../functions/_shared/salary-benchmarks.js";
// @ts-expect-error plain JS edge module
import { jobPostingJsonLd } from "../../functions/_shared/seo.js";

const rows = [
  { title: "Senior Software Engineer", salary: "$150K – $190K" },
  { title: "Senior Backend Engineer", salary: "$160K – $200K • Offers Equity" },
  { title: "Senior Platform Engineer", salary: "$140K – $180K" },
  { title: "Senior Data Engineer", salary: "CA$150K – CA$190K" }, // non-USD: excluded
  { title: "Marketing Manager", salary: "£60K – £70K" }, // non-USD: excluded
];

describe("edge salary benchmarks", () => {
  it("computes USD-only medians with sample counts", () => {
    const { benchmarks, sampleSize } = computeBenchmarks(rows);
    expect(sampleSize).toBe(3);
    const eng = benchmarks.find((b: any) => b.family === "Engineering" && b.level === "Senior");
    expect(eng.count).toBe(3);
    expect(eng.median).toBe(170_000);
  });

  it("renders tables only with >=3 listings behind a figure", () => {
    const { benchmarks, sampleSize } = computeBenchmarks(rows);
    const table = salaryTableHtml(benchmarks, sampleSize);
    expect(table).toContain("Median remote salary by job family");
    expect(table).toContain("$170K (3)");
    expect(familySalaryHtml(benchmarks, "Engineering", "What roles pay")).toContain("<td>3</td>");
    expect(familySalaryHtml(benchmarks, "Design", "What roles pay")).toBe("");
    expect(salaryTableHtml([], 0)).toBe("");
  });
});

describe("JobPosting employmentType", () => {
  const base = {
    id: "1", title: "Engineer", company: "Acme", location: "Remote - United States",
    is_remote: true, description: "x".repeat(1500), posted_at: "2026-12-01T00:00:00Z",
  };
  it.each([
    ["Freelance-Remote", "CONTRACTOR"],
    ["Modified Full-Time", "FULL_TIME"],
    ["Full-time Employee", "FULL_TIME"],
    ["Regular - Full Time", "FULL_TIME"],
    ["Part-Time", "PART_TIME"],
  ])("maps %s to %s", (input, expected) => {
    expect(jobPostingJsonLd({ ...base, employment_type: input }).employmentType).toBe(expected);
  });
  it("omits employmentType for bare Remote", () => {
    expect(jobPostingJsonLd({ ...base, employment_type: "Remote" }).employmentType).toBeUndefined();
  });
});
