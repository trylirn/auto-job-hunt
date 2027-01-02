import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { jobFilterFields, normalizeEmployment, maintainJobFilters } from "../../functions/_shared/job-filters.js";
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
  it("deep-filter request awaits a backfill chunk; zero counts never cached", () => {
    const api = readFileSync("functions/api/[[path]].js", "utf8");
    expect(api).toContain("await maybeMaintainJobFilters(env.DB)");
    expect(api).toContain('"totalCount":0');
    expect(api).toContain("__v','cost3'");
    expect(api).toContain("materialised(env,'companies-live-v1'");
    expect(api).not.toContain("like(['title','company','description']");
    const jf = readFileSync("functions/_shared/job-filters.js", "utf8");
    expect(jf).toContain("schema_state");
    expect(jf).toContain("DROP INDEX IF EXISTS jobs_filter_unparsed");
  });
  it("backfill prioritises salary rows and sub-batches updates at 50", async () => {
    const batches: number[] = [];
    const salaryRows = Array.from({ length: 120 }, (_, i) => ({
      id: `s${i}`, title: "Senior Engineer", salary: "$120k - $160k", job_type: "FullTime", employment_type: null,
    }));
    const generalRows = Array.from({ length: 30 }, (_, i) => ({
      id: `g${i}`, title: "Designer", salary: null, job_type: "Full-time", employment_type: null,
    }));
    const db = {
      prepare(sql: string) {
        return {
          bind: (..._a: unknown[]) => ({
            all: async () => ({ results: sql.includes("salary IS NOT NULL") ? salaryRows : generalRows }),
            run: async () => ({}),
          }),
          run: async () => ({}),
        };
      },
      batch: async (stmts: unknown[]) => { batches.push(stmts.length); },
    };
    const res = await maintainJobFilters(db as never, { batch: 200 });
    expect(res.written).toBe(150);
    expect(Math.max(...batches)).toBeLessThanOrEqual(50);
  });
});
