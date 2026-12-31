import { describe, expect, it, vi } from "vitest";
// @ts-expect-error plain JS shared module
import { previewDescription, resumeAllowance, buildDailyDigest, sendViaPlunk, FREE_RESUME_CHECKS } from "../../functions/_shared/free-hooks.js";
// @ts-expect-error plain JS shared module
import { gateJob } from "../../functions/_shared/membership.js";

const long = "<p>" + "Build remote products with a distributed team. ".repeat(80) + "</p><p>SECRET_TAIL apply at https://example.com/apply</p>";

describe("free hooks: full posts free for everyone (paywall removed 2026-12-31)", () => {
  it("full long description and apply link free signed-out and signed-in", () => {
    const job = { title: "x", apply_url: "https://a.co/apply", url: null, external_id: "1", description: long, clean_description: long };
    const free = gateJob(job, false);
    expect(free.members_only).toBe(false);
    expect(free.description_truncated).toBe(false);
    expect(free.description).toContain("SECRET_TAIL");
    expect(free.description).toContain("example.com");
    expect(free.apply_url).toBe("https://a.co/apply");
    const member = gateJob(job, true);
    expect(member.description).toContain("SECRET_TAIL");
    expect(member.description_truncated).toBe(false);
  });
  it("short descriptions are not truncated", () => {
    expect(previewDescription("<p>Short role.</p>")).toEqual({ text: "Short role.", truncated: false });
  });
});

describe("free hooks: 5 resume checks", () => {
  it("counts down 5 free to zero, $6 pass holders unlimited", () => {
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
  it("posts to a single /v1/send whether PLUNK_API_URL ends in /v1 or not", async () => {
    // Live Pages env ends in /v1 (newsletter posts {PLUNK_API_URL}/contacts);
    // appending /v1/send blindly produced /v1/v1/send and pitch sends 404'd.
    for (const apiUrl of [
      "https://plunk.example.com",
      "https://plunk.example.com/",
      "https://plunk.example.com/v1",
      "https://plunk.example.com/v1/",
    ]) {
      const fetchFn = vi.fn(async () => ({ ok: true, status: 200 }));
      const out = await sendViaPlunk(
        { PLUNK_API_URL: apiUrl, PLUNK_SECRET_KEY: "sk_test" },
        { to: "a@b.com", subject: "s", html: "<p>x</p>", replyTo: "ada@example.com" },
        fetchFn);
      expect(out).toEqual({ configured: true, sent: true });
      expect(fetchFn).toHaveBeenCalledTimes(1);
      expect(fetchFn.mock.calls[0][0]).toBe("https://plunk.example.com/v1/send");
    }
  });
  it("retries without from when Plunk rejects the sender (live pitch failure)", async () => {
    const bodies: any[] = [];
    const fetchFn = vi.fn(async (_url: string, opts: any) => {
      const body = JSON.parse(opts.body); bodies.push(body);
      return body.from
        ? { ok: false, status: 422, text: async () => "sender not verified" }
        : { ok: true, status: 200 };
    });
    const out = await sendViaPlunk(
      { PLUNK_API_URL: "https://plunk.example.com/v1", PLUNK_SECRET_KEY: "sk_test" },
      { to: "a@b.com", subject: "s", html: "<p>x</p>" }, fetchFn as any);
    expect(out.sent).toBe(true);
    expect(bodies).toHaveLength(2);
    expect(bodies[0].from).toBe("hello@eplicant.com");
    expect(bodies[1].from).toBeUndefined();
  });
});
