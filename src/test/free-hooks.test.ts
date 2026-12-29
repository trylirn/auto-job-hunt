import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { previewDescription, resumeAllowance, buildDailyDigest, sendViaPlunk, FREE_RESUME_CHECKS } from "../../functions/_shared/free-hooks.js";
// @ts-expect-error plain JS shared module
import { gateJob } from "../../functions/_shared/membership.js";

const long = "<p>" + "Build remote products with a distributed team. ".repeat(80) + "</p><p>SECRET_TAIL apply at https://example.com/apply</p>";

describe("free hooks: partial posts", () => {
  it("truncates long descriptions for non-members, full for members", () => {
    const job = { title: "x", apply_url: "https://a.co/apply", url: null, external_id: "1", description: long, clean_description: long };
    const free = gateJob(job, false);
    expect(free.description_truncated).toBe(true);
    expect(free.description).not.toContain("SECRET_TAIL");
    expect(free.description).not.toContain("example.com");
    expect(free.apply_url).toBeNull();
    const member = gateJob(job, true);
    expect(member.description).toContain("SECRET_TAIL");
    expect(member.description_truncated).toBe(false);
  });
  it("short descriptions are not truncated", () => {
    expect(previewDescription("<p>Short role.</p>")).toEqual({ text: "Short role.", truncated: false });
  });
});

describe("free hooks: 5 resume checks", () => {
  it("counts down to zero, members unlimited", () => {
    expect(FREE_RESUME_CHECKS).toBe(5);
    expect(resumeAllowance(0, false)).toMatchObject({ remaining: 5, limit: 5 });
    expect(resumeAllowance(5, false).remaining).toBe(0);
    expect(resumeAllowance(99, true)).toMatchObject({ unlimited: true, remaining: null });
  });
});

describe("free hooks: daily digest", () => {
  it("builds anchored email with unsubscribe, no raw job URLs in HTML", () => {
    const m = buildDailyDigest(
      [{ slug: "eng-acme", title: "Engineer", company: "Acme", location: "Worldwide" }],
      { unsubscribeUrl: "https://eplicant.com/api/newsletter/daily/unsubscribe?email=a%40b.com&token=t", dateLabel: "2026-12-29" });
    expect(m.subject).toContain("2026-12-29");
    expect(m.html).toContain('href="https://eplicant.com/job/eng-acme');
    expect(m.html).toContain("Unsubscribe from the daily email");
    expect(m.html).not.toContain(">https://");
  });
  it("does not send without Plunk config", async () => {
    expect(await sendViaPlunk({}, { to: "a@b.com", subject: "s", html: "<p>x</p>" }))
      .toEqual({ configured: false, sent: false });
    expect(await sendViaPlunk({ PLUNK_API_URL: "https://plunk.example.com", PLUNK_SECRET_KEY: "pk_public" },
      { to: "a@b.com", subject: "s", html: "<p>x</p>" })).toEqual({ configured: false, sent: false });
  });
});
