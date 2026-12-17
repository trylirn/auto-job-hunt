import { describe, expect, it } from "vitest";
import { isGumroadOrderComplete, membershipActivated, overlayCheckoutUrl } from "@/lib/gumroad";

describe("gumroad overlay checkout", () => {
  it("strips wanted=true so gumroad.js opens the overlay, keeps variant/frequency, prefills email", () => {
    const u = new URL(overlayCheckoutUrl(
      "https://nokunato.gumroad.com/l/eplicant?wanted=true&variant=Member&monthly=true&plan=month",
      "a@b.com",
    )!);
    expect(u.searchParams.get("wanted")).toBeNull();
    expect(u.searchParams.get("variant")).toBe("Member");
    expect(u.searchParams.get("monthly")).toBe("true");
    expect(u.searchParams.get("email")).toBe("a@b.com");
    const pass = new URL(overlayCheckoutUrl("https://nokunato.gumroad.com/l/eplicant-7-day-pass?wanted=true&plan=pass")!);
    expect(pass.searchParams.get("wanted")).toBeNull();
    expect(pass.pathname).toBe("/l/eplicant-7-day-pass");
  });

  it("rejects non-Gumroad and malformed URLs", () => {
    expect(overlayCheckoutUrl("https://evil.example/l/x?wanted=true")).toBeNull();
    expect(overlayCheckoutUrl("not a url")).toBeNull();
    expect(overlayCheckoutUrl(null)).toBeNull();
    expect(overlayCheckoutUrl(undefined)).toBeNull();
  });

  it("recognises order-complete messages only from Gumroad origins", () => {
    expect(isGumroadOrderComplete("https://gumroad.com", JSON.stringify({ postmessage: "gumroad_order_complete" }))).toBe(true);
    expect(isGumroadOrderComplete("https://nokunato.gumroad.com", { type: "gumroad_order_complete" })).toBe(true);
    expect(isGumroadOrderComplete("https://evil.example", JSON.stringify({ postmessage: "gumroad_order_complete" }))).toBe(false);
    expect(isGumroadOrderComplete("https://gumroad.com", { type: "loaded" })).toBe(false);
    expect(isGumroadOrderComplete("https://gumroad.com", "not json")).toBe(false);
  });

  it("detects activation for new members and extension for renewals, not instant success", () => {
    expect(membershipActivated({ member: false }, { member: true, current_period_end: "2027-01-01" })).toBe(true);
    expect(membershipActivated(null, { member: true })).toBe(true);
    expect(membershipActivated({ member: false }, { member: false })).toBe(false);
    expect(membershipActivated({ member: false }, null)).toBe(false);
    // Existing member who merely clicked renew: no change yet.
    const base = { member: true, current_period_end: "2027-01-16T00:00:00Z" };
    expect(membershipActivated(base, { member: true, current_period_end: "2027-01-16T00:00:00Z" })).toBe(false);
    expect(membershipActivated(base, { member: true, current_period_end: "2027-02-15T00:00:00Z" })).toBe(true);
  });
});
