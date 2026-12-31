import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS worker modules
import {
  collapseJobs, capJobs, mergeVariants, eligibilityLabel,
  isStaffingBoard, descriptionSimilarity, STAFFING_CAP, COMPANY_CAP,
} from "../../worker/src/collapse.js";
// @ts-expect-error plain JS shared modules
import { gateJob } from "../../functions/_shared/membership.js";

const desc = (place: string) =>
  `We are hiring a mobile engineer to build our finance app for customers in ${place}. ` +
  "You will ship features with a distributed team, own services end to end, write tests, " +
  "review code, and work with product managers and designers across time zones every day.";

const job = (over: Record<string, unknown>) => ({
  title: "Mobile Engineer", company: "Bjakcareer", location: "Ireland",
  description: desc("Ireland"), url: "https://jobs.example/1",
  source: "ashby", external_id: "bjak-1", posted_at: "2026-12-18T00:00:00Z",
  ...over,
});

describe("per-country duplicate collapse", () => {
  it("collapses same title+company across countries, keeping labels and links", () => {
    const out = collapseJobs([
      job({}),
      job({ location: "Austria", description: desc("Austria"), url: "https://jobs.example/2", external_id: "bjak-2" }),
      job({ location: "China", description: desc("China"), url: "https://jobs.example/3", external_id: "bjak-3" }),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].location).toBe("Ireland, Austria, China");
    expect(out[0].apply_variants).toEqual([
      { location: "Ireland", url: "https://jobs.example/1" },
      { location: "Austria", url: "https://jobs.example/2" },
      { location: "China", url: "https://jobs.example/3" },
    ]);
    expect(out[0].variant_external_ids).toEqual(["bjak-2", "bjak-3"]);
    expect(out[0].url).toBe("https://jobs.example/1"); // direct employer link kept
  });

  it("does not collapse distinct roles sharing a title", () => {
    const out = collapseJobs([
      job({ company: "Pavago", title: "Sales Development Representative", location: "Canada",
        description: "Cold call dentists in Ontario, book demos for a dental software client, hit quota." }),
      job({ company: "Pavago", title: "Sales Development Representative", location: "Kenya",
        description: "Qualify inbound leads for a logistics startup, manage HubSpot pipelines, run email sequences for freight brokers.",
        url: "https://jobs.example/9", external_id: "pav-9" }),
    ]);
    expect(out).toHaveLength(2);
  });

  it("similarity separates duplicates from distinct roles", () => {
    expect(descriptionSimilarity(desc("Ireland"), desc("Austria"))).toBeGreaterThan(0.85);
    expect(descriptionSimilarity(desc("Ireland"), "Completely different role about cooking food in a kitchen daily")).toBeLessThan(0.85);
  });

  it("eligibility label drops city, keeps state/country", () => {
    expect(eligibilityLabel("Knoxville, Tennessee, United States")).toBe("Tennessee, United States");
    expect(eligibilityLabel("Ireland")).toBe("Ireland");
    const merged = mergeVariants([
      { location: "Remote", url: "https://x/1" },
      { location: "Ireland", url: "https://x/2" },
    ]);
    expect(merged.location).toBe("Ireland"); // plain Remote dropped when places exist
  });
});

describe("staffing/aggregator caps", () => {
  it("detects staffing boards by name and keyword", () => {
    expect(isStaffingBoard({ slug: "pavago", name: "Pavago" })).toBe(true);
    expect(isStaffingBoard({ slug: "acme-staffing", name: "Acme Staffing" })).toBe(true);
    expect(isStaffingBoard({ slug: "gitlab", name: "GitLab" })).toBe(false);
  });

  it("caps staffing at 100 newest, other companies at 300", () => {
    const many = Array.from({ length: 350 }, (_, i) => job({
      external_id: `x-${i}`, title: `Role ${i}`,
      posted_at: new Date(Date.UTC(2026, 11, 1) + i * 3600_000).toISOString(),
    }));
    const staffing = capJobs(many, { slug: "pavago", name: "Pavago" });
    expect(staffing.kept).toHaveLength(STAFFING_CAP);
    expect(staffing.capped).toBe(250);
    expect(staffing.kept[0].external_id).toBe("x-349"); // newest first
    expect(capJobs(many, { slug: "gitlab", name: "GitLab" }).kept).toHaveLength(COMPANY_CAP);
  });
});

describe("variant links free for everyone (paywall removed 2026-12-31)", () => {
  const collapsed = {
    id: "1", apply_url: "https://jobs.example/1", url: "https://jobs.example/1",
    external_id: "bjak-1", description: "see https://jobs.example/1",
    clean_description: null, location: "Ireland, Austria",
    apply_variants: [
      { location: "Ireland", url: "https://jobs.example/1" },
      { location: "Austria", url: "https://jobs.example/2" },
    ],
  };
  it("signed-out visitors see labels and every apply link, free", () => {
    const gated = gateJob(collapsed, false);
    expect(gated.members_only).toBe(false);
    expect(gated.apply_url).toBe("https://jobs.example/1");
    expect(gated.apply_variants).toEqual([
      { location: "Ireland", url: "https://jobs.example/1" },
      { location: "Austria", url: "https://jobs.example/2" },
    ]);
    expect(gated.location).toBe("Ireland, Austria"); // search/labels preserved
  });
  it("signed-in visitors keep every direct link too", () => {
    const gated = gateJob(collapsed, true);
    expect(gated.members_only).toBe(false);
    expect(gated.apply_variants[1].url).toBe("https://jobs.example/2");
  });
});
