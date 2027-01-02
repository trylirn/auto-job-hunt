import { describe, expect, it, vi } from "vitest";
// @ts-ignore plain JS shared module
import { normalizeEmail, parseSubscriberCsv, plunkConfig, subscribeToPlunk } from "../../functions/_shared/plunk-newsletter.js";

const ENV = { PLUNK_API_URL: "https://plunk-api.eplicant.com/v1", PLUNK_SECRET_KEY: "sk_test" };

describe("plunk newsletter", () => {
  it("normalizes and validates emails", () => {
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com");
    expect(normalizeEmail("not-an-email")).toBeNull();
    expect(normalizeEmail("a@b")).toBeNull();
    expect(normalizeEmail("")).toBeNull();
  });

  it("requires https API URL and a secret (not public) key", () => {
    expect(plunkConfig(ENV).configured).toBe(true);
    expect(plunkConfig({ ...ENV, PLUNK_SECRET_KEY: "pk_public" }).configured).toBe(false);
    expect(plunkConfig({ ...ENV, PLUNK_API_URL: "http://plunk-api.eplicant.com" }).configured).toBe(false);
    expect(plunkConfig({}).configured).toBe(false);
  });

  it("queues (no throw, no fetch) when Plunk is not configured yet", async () => {
    const fetchFn = vi.fn();
    const out = await subscribeToPlunk({}, { email: "ada@example.com" }, fetchFn);
    expect(out).toEqual({ configured: false, synced: false, contactId: null, isNew: null });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("upserts a subscribed contact server-side with bearer secret", async () => {
    const fetchFn = vi.fn(async () => ({
      ok: true, status: 201,
      json: async () => ({ id: "cnt_1", _meta: { isNew: true } }),
    }));
    const out = await subscribeToPlunk(ENV,
      { email: "ada@example.com", source: "home-newsletter", page: "/", consentAt: "2026-12-19T00:00:00.000Z" },
      fetchFn);
    expect(out).toEqual({ configured: true, synced: true, contactId: "cnt_1", isNew: true });
    const [url, init] = fetchFn.mock.calls[0] as any[];
    expect(url).toBe("https://plunk-api.eplicant.com/contacts");
    expect(init.headers.Authorization).toBe("Bearer sk_test");
    expect(JSON.parse(init.body)).toEqual({
      email: "ada@example.com",
      subscribed: true,
      data: { source: "home-newsletter", signup_page: "/", consent_at: "2026-12-19T00:00:00.000Z" },
    });
  });

  it("adds subscribed contacts to the configured segment", async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: "cnt_1" }) }));
    await subscribeToPlunk({ ...ENV, PLUNK_SEGMENT_ID: "seg_1" }, { email: "ada@example.com" }, fetchFn);
    expect(fetchFn.mock.calls.map((c: any[]) => c[0])).toEqual([
      "https://plunk-api.eplicant.com/contacts",
      "https://plunk-api.eplicant.com/segments/seg_1/members",
    ]);
  });

  it("parses an existing-subscriber CSV and never resurrects opt-outs", () => {
    const out = parseSubscriberCsv([
      "email,subscribed,source,consent_at",
      "Ada@Example.com,true,google-sheet,2026-12-01",
      "ada@example.com,false,google-sheet,2026-12-02",
      '"quoted,local"@example.com,yes,form,',
      "bounced@example.com,bounced,google-sheet,",
      "not-an-email,true,form,",
    ].join("\n"));
    expect(out.invalid).toBe(1);
    expect(out.duplicates).toBe(1);
    const byEmail = Object.fromEntries(out.contacts.map((c: any) => [c.email, c]));
    expect(byEmail["ada@example.com"].subscribed).toBe(false);
    expect(byEmail["bounced@example.com"].subscribed).toBe(false);
    expect(out.contacts).toHaveLength(3);
  });

  it("accepts a bare one-email-per-line list", () => {
    const out = parseSubscriberCsv("ada@example.com\nbob@example.com\n");
    expect(out.contacts.map((c: any) => c.email)).toEqual(["ada@example.com", "bob@example.com"]);
    expect(out.contacts.every((c: any) => c.subscribed)).toBe(true);
  });
});
