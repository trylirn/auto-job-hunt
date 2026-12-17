import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { gateJob, gateFounders, polarGrant, verifyPolarSignature } from "../../functions/_shared/membership.js";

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
  it("grants from Polar order/subscription by email and plan amount", () => {
    const g = polarGrant({ type: "order.paid", data: { amount: 2000, customer: { email: "A@B.com" } } });
    expect(g.email).toBe("a@b.com"); expect(g.plan).toBe("month");
    expect(polarGrant({ type: "order.created", data: {} })).toBeNull();
  });
  it("verifies standard-webhooks signatures", async () => {
    const secret = "whsec_" + btoa("test-secret-key-123456");
    const body = JSON.stringify({ type: "order.paid" });
    const id = "msg_1", ts = String(Math.floor(Date.now() / 1000));
    const key = await crypto.subtle.importKey("raw", Uint8Array.from(atob(secret.slice(6)), c => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
    const sig = "v1," + btoa(String.fromCharCode(...new Uint8Array(mac)));
    const headers = new Headers({ "webhook-id": id, "webhook-timestamp": ts, "webhook-signature": sig });
    expect(await verifyPolarSignature(secret, headers, body)).toBe(true);
    expect(await verifyPolarSignature(secret, headers, body + "x")).toBe(false);
  });
});
