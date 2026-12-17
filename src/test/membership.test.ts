import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { gateJob, gateFounders, paystackCharge, paystackGrant, verifyPaystackSignature } from "../../functions/_shared/membership.js";

describe("membership gating", () => {
  it("strips apply links for non-members, keeps for members", () => {
    const job = { title: "x", apply_url: "https://a.co/apply", url: "https://a.co", external_id: "1", description: '<a href="https://a.co/apply">Apply</a>', clean_description: null };
    const free = gateJob(job, false);
    expect(free.apply_url).toBeNull(); expect(free.url).toBeNull();
    expect(free.description).not.toContain("a.co");
    expect(gateJob(job, true).apply_url).toBe("https://a.co/apply");
  });
  it("locks founder email/linkedin for non-members", () => {
    const f = [{ name: "Ada", email: "ada@co.com", email_label: "verified", linkedin_url: "https://linkedin.com/in/ada" }];
    expect(gateFounders(f, false)[0].email).toBeNull();
    expect(gateFounders(f, false)[0].linkedin_url).toBeNull();
    expect(gateFounders(f, true)[0].email).toBe("ada@co.com");
  });
  it("charges USD only when enabled, else NGN via rate or override", () => {
    expect(paystackCharge({ PAYSTACK_CURRENCY: "USD" }, "month")).toEqual({ currency: "USD", amount: 2000 });
    expect(paystackCharge({ PAYSTACK_CURRENCY: "USD" }, "sponsored")).toEqual({ currency: "USD", amount: 4500 });
    expect(paystackCharge({}, "week")).toBeNull();
    expect(paystackCharge({ PAYSTACK_USD_NGN_RATE: "1500" }, "week")).toEqual({ currency: "NGN", amount: 900000 });
    expect(paystackCharge({ PAYSTACK_PRICE_WEEK_NGN: "9500" }, "week")).toEqual({ currency: "NGN", amount: 950000 });
  });
  it("grants membership and sponsored from successful charges only", () => {
    const g = paystackGrant({ status: "success", reference: "epl_1", amount: 2000, currency: "USD",
      customer: { email: "A@B.com", customer_code: "CUS_1" }, metadata: { type: "membership", plan: "month" } });
    expect(g.email).toBe("a@b.com"); expect(g.plan).toBe("month");
    expect(paystackGrant({ status: "failed", reference: "x", metadata: { type: "membership", plan: "month" } })).toBeNull();
    const sp = paystackGrant({ status: "success", reference: "epl_2", amount: 4500, currency: "USD",
      customer: { email: "a@b.com" }, metadata: { type: "sponsored", listing_id: "L1" } });
    expect(sp.type).toBe("sponsored"); expect(sp.listing_id).toBe("L1");
  });
  it("verifies Paystack HMAC-SHA512 webhook signatures", async () => {
    const secret = "sk_test_example", body = JSON.stringify({ event: "charge.success" });
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
    const sig = [...new Uint8Array(mac)].map((x) => x.toString(16).padStart(2, "0")).join("");
    expect(await verifyPaystackSignature(secret, sig, body)).toBe(true);
    expect(await verifyPaystackSignature(secret, sig, body + "x")).toBe(false);
    expect(await verifyPaystackSignature(secret, "", body)).toBe(false);
  });
});
