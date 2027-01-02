// @ts-nocheck
/**
 * Security-audit regressions (2027-01-02): Clerk verified-email identity,
 * Gumroad product gate, apply-URL scheme gate, directory-list contact
 * PII summary, server sanitiser payloads.
 */
import { describe, expect, it } from "vitest";
import { clerkUser } from "../../functions/_shared/clerk-auth.js";
import {
  contactSummary, gateJob, gumroadEvent, gumroadListingEvent, safeApplyUrl,
} from "../../functions/_shared/membership.js";
import { sanitizeHtml } from "../../functions/_shared/html.js";

describe("Clerk identity requires a verified email", () => {
  const env = { CLERK_SECRET_KEY: "sk_test_dummy" };
  const fetchFor = (verification) => async () => ({
    ok: true,
    json: async () => ({
      id: "user_1", primary_email_address_id: "e1",
      email_addresses: [{ id: "e1", email_address: "owner@example.com", verification }],
    }),
  });
  it("rejects unverified primary email (owner impersonation via signup)", async () => {
    await expect(clerkUser(env, "user_1", { fetchImpl: fetchFor({ status: "unverified" }) }))
      .rejects.toThrow(/not verified/i);
    await expect(clerkUser(env, "user_1", { fetchImpl: fetchFor(undefined) }))
      .rejects.toThrow(/not verified/i);
  });
  it("accepts verified primary email", async () => {
    const u = await clerkUser(env, "user_1", { fetchImpl: fetchFor({ status: "verified" }) });
    expect(u.email).toBe("owner@example.com");
  });
});

describe("Gumroad events require a known product", () => {
  const env = { GUMROAD_SELLER_ID: "s1" };
  it("membership ping without product_id never grants", () => {
    expect(gumroadEvent(
      { seller_id: "s1", email: "a@b.com", price: "600", sale_id: "x", resource_name: "sale" },
      env).action).toBe("ignore");
  });
  it("listing ping without product_id never grants", () => {
    expect(gumroadListingEvent(
      { seller_id: "s1", email: "a@b.com", price: "2500", sale_id: "x", resource_name: "sale",
        url_params: { listing_type: "job", listing_id: "job1" } },
      env).action).toBe("ignore");
  });
});

describe("apply URL scheme gate", () => {
  it("drops javascript:/data: targets, keeps https/mailto", () => {
    expect(safeApplyUrl("javascript:alert(1)")).toBeNull();
    expect(safeApplyUrl("data:text/html,<script>1</script>")).toBeNull();
    expect(safeApplyUrl("https://acme.com/apply")).toBe("https://acme.com/apply");
    expect(safeApplyUrl("mailto:jobs@acme.com")).toBe("mailto:jobs@acme.com");
    const job = gateJob({ title: "T", apply_url: "javascript:alert(1)", url: "https://acme.com",
      payment_status: "paid", is_featured: 1, featured_until: "2999-01-01" }, false);
    expect(job.apply_url).toBeNull();
  });
});

describe("directory list contact summary carries no PII", () => {
  it("strips email and LinkedIn, keeps name/title/label", () => {
    const out = contactSummary([{ name: "Ada", title: "CEO", email: "ada@acme.com",
      linkedin_url: "https://www.linkedin.com/in/ada", email_label: "likely" }]);
    expect(out).toEqual([{ name: "Ada", title: "CEO", email_label: "likely", contact_locked: false }]);
    expect(JSON.stringify(out)).not.toContain("ada@acme.com");
  });
});

describe("server HTML sanitiser", () => {
  it("neutralises script/event-handler/javascript payloads", () => {
    for (const payload of [
      "<p onclick=alert(1)>x</p>",
      '<a href="javascript:alert(1)">x</a>',
      "<scr<script>ipt>alert(1)</script>",
      "<p><img src=x onerror=alert(1)></p>",
      "<svg><animate onbegin=alert(1)>",
      "<details open ontoggle=alert(1)>x",
    ]) {
      const out = sanitizeHtml(payload);
      expect(out).not.toMatch(/<script|onclick|onerror|onbegin|ontoggle|javascript:/i);
    }
  });
});
