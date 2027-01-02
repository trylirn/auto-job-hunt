import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { jobFilterFields, normalizeEmployment } from "../../functions/_shared/job-filters.js";
import { readFileSync } from "node:fs";

describe("deep filters materialisation", () => {
  it("parses USD range to numeric min/max", () => {
    expect(jobFilterFields({ title: "Senior Engineer", salary: "$120k - $160k", job_type: "FullTime" }))
      .toEqual({ salary_min_usd: 120000, salary_max_usd: 160000, seniority: "Senior", employment_norm: "Full-time" });
  });
  it("non-USD / unstated salary parses to 0, never estimated", () => {
    expect(jobFilterFields({ title: "Designer", salary: "£60,000" }).salary_max_usd).toBe(0);
    expect(jobFilterFields({ title: "Designer" }).salary_max_usd).toBe(0);
  });
  it("normalises employment variants", () => {
    expect(normalizeEmployment("FullTime")).toBe("Full-time");
    expect(normalizeEmployment(null, "Contractor")).toBe("Contract");
    expect(normalizeEmployment("Remote")).toBe("");
  });
  it("API filters use indexed columns, no description scan for filters", () => {
    const api = readFileSync("functions/api/[[path]].js", "utf8");
    expect(api).toContain("salary_max_usd>=?");
    expect(api).toContain("seniority=?");
    expect(api).toContain("employment_norm=?");
    expect(api).toContain("salary_max_usd DESC,posted_at DESC");
    const mig = readFileSync("migrations/0023_job_deep_filters.sql", "utf8");
    expect(mig).toContain("jobs_salary_max_live");
  });
});
