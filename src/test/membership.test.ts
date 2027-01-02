import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS shared module
import { gateJob, gateFounders, paystackCharge, paystackGrant, verifyPaystackSignature, gumroadEnabled, gumroadCheckoutUrl, parseGumroadPing, gumroadPlan, gumroadEvent, membershipSummary, gumroadCancel, gumroadManageUrl, gumroadListingCheckoutUrl, gumroadListingEvent, isPaidFeaturedFree, isOwnerAccess, ownerAccessSummary } from "../../functions/_shared/membership.js";

describe("paywall removed 2026-12-31: jobs and contacts free for everyone", () => {
  it("apply links and full description free signed-out and signed-in", () => {
    const job = { title: "x", apply_url: "https://a.co/apply", url: "https://a.co", external_id: "1", description: '<a href="https://a.co/apply">Apply</a>', clean_description: null };
    const free = gateJob(job, false);
    expect(free.members_only).toBe(false);
    expect(free.description_truncated).toBe(false);
    expect(free.apply_url).toBe("https://a.co/apply"); expect(free.url).toBe("https://a.co");
    expect(free.description).toContain("a.co");
    expect(gateJob(job, true).apply_url).toBe("https://a.co/apply");
  });
  it("paid $25 featured job flagged free_for_all until featured_until; expiry does not re-gate", () => {
    const future = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 19).replace("T", " ");
    const job = { title: "x", apply_url: "https://a.co/apply", url: "https://a.co", external_id: "1",
      description: '<a href="https://a.co/apply">Apply</a>', clean_description: null,
      is_featured: 1, featured_until: future, payment_status: "paid",
      apply_variants: [{ location: "Worldwide", url: "https://a.co/apply" }] };
    const free = gateJob(job, false);
    expect(free.free_for_all).toBe(true); expect(free.members_only).toBe(false);
    expect(free.apply_url).toBe("https://a.co/apply");
    expect(free.apply_variants[0].url).toBe("https://a.co/apply");
    expect(free.description).toContain("a.co");
    expect(free.payment_status).toBeUndefined();
    expect(isPaidFeaturedFree(job)).toBe(true);
    // Expired, unpaid-featured, paid-unfeatured and refunded lose only the
    // featured flag: with the paywall gone the job itself stays free.
    for (const variant of [
      { ...job, featured_until: "2020-01-01 00:00:00" },
      { ...job, payment_status: "pending" },
      { ...job, is_featured: 0 },
      { ...job, payment_status: "refunded" },
      { ...job, featured_until: null },
    ]) {
      const gated = gateJob(variant, false);
      expect(gated.free_for_all).toBe(false);
      expect(gated.members_only).toBe(false);
      expect(gated.apply_url).toBe("https://a.co/apply");
    }
  });
  it("founder email/linkedin free signed-out, label kept", () => {
    const f = [{ name: "Ada", email: "ada@co.com", email_label: "verified", linkedin_url: "https://linkedin.com/in/ada" }];
    expect(gateFounders(f, false)[0]).toMatchObject({ email: "ada@co.com", email_label: "verified", linkedin_url: "https://linkedin.com/in/ada", contact_locked: false });
    expect(gateFounders(f, true)[0].email).toBe("ada@co.com");
  });
  it("charges USD only when enabled, else NGN via rate or override", () => {
    expect(paystackCharge({ PAYSTACK_CURRENCY: "USD" }, "month")).toEqual({ currency: "USD", amount: 2000 });
    expect(paystackCharge({ PAYSTACK_CURRENCY: "USD" }, "sponsored")).toEqual({ currency: "USD", amount: 4900 });
    expect(paystackCharge({}, "month")).toBeNull();
    expect(paystackCharge({ PAYSTACK_USD_NGN_RATE: "1500" }, "month")).toEqual({ currency: "NGN", amount: 3000000 });
    expect(paystackCharge({ PAYSTACK_PRICE_MONTH_NGN: "31000" }, "month")).toEqual({ currency: "NGN", amount: 3100000 });
  });
  it("grants membership and sponsored from successful charges only", () => {
    const g = paystackGrant({ status: "success", reference: "epl_1", amount: 2000, currency: "USD",
      customer: { email: "A@B.com", customer_code: "CUS_1" }, metadata: { type: "membership", plan: "month" } });
    expect(g.email).toBe("a@b.com"); expect(g.plan).toBe("month");
    expect(paystackGrant({ status: "failed", reference: "x", metadata: { type: "membership", plan: "month" } })).toBeNull();
    const sp = paystackGrant({ status: "success", reference: "epl_2", amount: 4900, currency: "USD",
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
  it("builds Gumroad checkout links with variant and email prefill", () => {
    const env = { GUMROAD_PRODUCT_URL: "https://nokunato.gumroad.com/l/eplicant", GUMROAD_SELLER_ID: "seller1" };
    expect(gumroadEnabled(env)).toBe(true);
    expect(gumroadEnabled({ GUMROAD_PRODUCT_URL: env.GUMROAD_PRODUCT_URL })).toBe(false);
    const u = new URL(gumroadCheckoutUrl(env, "month", "a@b.com"));
    expect(u.searchParams.get("wanted")).toBe("true");
    expect(u.searchParams.get("variant")).toBe("Member");
    expect(u.searchParams.get("monthly")).toBe("true");
    const q = new URL(gumroadCheckoutUrl(env, "quarter"));
    expect(q.searchParams.get("variant")).toBe("Member");
    expect(q.searchParams.get("quarterly")).toBe("true");
    expect(u.searchParams.get("email")).toBe("a@b.com");
    expect(gumroadCheckoutUrl(env, "week")).toBeNull();
    // $6 7-day pass: separate one-time product, disabled until URL set,
    // and its absence must not disable subscription checkout.
    expect(gumroadCheckoutUrl(env, "pass")).toBeNull();
    const passEnv = { ...env, GUMROAD_PASS_URL: "https://nokunato.gumroad.com/l/eplicant-pass" };
    const pu = new URL(gumroadCheckoutUrl(passEnv, "pass", "a@b.com"));
    expect(pu.pathname).toBe("/l/eplicant-pass");
    expect(pu.searchParams.get("wanted")).toBe("true");
    expect(pu.searchParams.get("plan")).toBe("pass");
    expect(pu.searchParams.get("monthly")).toBeNull();
    expect(pu.searchParams.get("email")).toBe("a@b.com");
  });
  it("parses form pings and infers plan from variant, then price", () => {
    const d = parseGumroadPing("seller_id=s1&email=A%40B.com&price=2000&variants%5BTier%5D=Member&resource_name=sale&sale_id=abc", "application/x-www-form-urlencoded");
    expect(d.variants.Tier).toBe("Member");
    expect(gumroadPlan(d)).toBe("month"); // Member tier: price decides
    expect(gumroadPlan({ price: "600" })).toBe("pass"); // $6 one-time pass
    expect(gumroadPlan({ product_name: "Eplicant 7-Day Pass", price: "600" })).toBe("pass");
    expect(gumroadPlan({ variants: { Tier: "7 days" } })).toBe("pass");
    expect(gumroadPlan({ variants: { Tier: "Member" }, recurrence: "quarterly" })).toBe("quarter");
    expect(gumroadPlan({ price: 4000 })).toBe("quarter");
    expect(gumroadPlan({ recurrence: "monthly" })).toBe("month");
    expect(gumroadPlan({ price: "123" })).toBeNull();
    // Discount/tax must not misclassify: recurrence + hint beat price.
    expect(gumroadPlan({ price: "2000", recurrence: "quarterly" })).toBe("quarter");
    expect(gumroadPlan({ price: "2200", url_params: { plan: "month" } })).toBe("month");
  });
  it("verifies seller_id and classifies grant/refund/cancel", () => {
    const env = { GUMROAD_SELLER_ID: "s1" };
    const sale = { seller_id: "s1", email: "A@B.com", price: "2000", sale_id: "x1", resource_name: "sale", product_id: "kjepoi" };
    expect(gumroadEvent(sale, env)).toMatchObject({ action: "grant", plan: "month", email: "a@b.com" });
    expect(gumroadEvent({ ...sale, seller_id: "nope" }, env).action).toBe("reject");
    expect(gumroadEvent({ ...sale, resource_name: "refund", refunded: "true" }, env))
      .toMatchObject({ action: "revoke", reason: "refund" });
    expect(gumroadEvent({ seller_id: "s1", user_email: "a@b.com", subscription_id: "sub1", resource_name: "cancellation", cancelled: "true", product_id: "kjepoi" }, env))
      .toMatchObject({ action: "ignore", reason: "cancel_pending_period_end", email: "a@b.com" });
    expect(gumroadEvent({ seller_id: "s1", user_email: "a@b.com", subscription_id: "sub1", resource_name: "subscription_ended", product_id: "kjepoi" }, env).action).toBe("revoke");
    expect(gumroadEvent({ ...sale, test: "true" }, env)).toMatchObject({ action: "ignore", reason: "test" });
    expect(gumroadEvent({ ...sale, price: "999" }, env)).toMatchObject({ action: "ignore", reason: "unknown_plan" });
    expect(gumroadEvent({ ...sale, price: "600", product_name: "Eplicant 7-Day Pass" }, env))
      .toMatchObject({ action: "grant", plan: "pass" });
    const filtered = { ...env, GUMROAD_PRODUCT_ID: "sub1", GUMROAD_PASS_PRODUCT_ID: "pass1" };
    expect(gumroadEvent({ ...sale, price: "600", product_id: "pass1" }, filtered))
      .toMatchObject({ action: "grant", plan: "pass" });
    // Regression: only pass ID configured must not ignore membership product
    expect(gumroadEvent({ ...sale, product_id: "kjepoi" },
      { ...env, GUMROAD_PASS_PRODUCT_ID: "ykfcvy" })).toMatchObject({ action: "grant", plan: "month" });
    expect(gumroadEvent({ ...sale, product_id: "other" }, filtered))
      .toMatchObject({ action: "ignore", reason: "other_product" });
  });
});

describe("owner whitelist", () => {
  it("nokunato@gmail.com gets permanent member access, others do not", () => {
    expect(isOwnerAccess("nokunato@gmail.com")).toBe(true);
    expect(isOwnerAccess("  Nokunato@Gmail.com ")).toBe(true);
    expect(isOwnerAccess("someone@gmail.com")).toBe(false);
    expect(isOwnerAccess("")).toBe(false);
    expect(isOwnerAccess(null)).toBe(false);
    // Env override replaces the default list.
    expect(isOwnerAccess("owner@co.com", { OWNER_ACCESS_EMAILS: "owner@co.com, other@co.com" })).toBe(true);
    expect(isOwnerAccess("nokunato@gmail.com", { OWNER_ACCESS_EMAILS: "owner@co.com" })).toBe(false);
  });
  it("owner summary is member with no expiry, renewal or unsubscribe", () => {
    const o = ownerAccessSummary();
    expect(o).toMatchObject({ member: true, owner_access: true, plan: "owner", status: "owner",
      current_period_end: null, auto_renews: false, can_unsubscribe: false });
    // Gating treats owner as member: apply link + founder contacts visible.
    const job = { apply_url: "https://a.co/apply", url: "https://a.co", external_id: "1", description: "x", clean_description: null };
    expect(gateJob(job, o.member).apply_url).toBe("https://a.co/apply");
    expect(gateJob(job, o.member).members_only).toBe(false);
    const f = [{ name: "Ada", email: "ada@co.com", linkedin_url: "https://linkedin.com/in/ada" }];
    expect(gateFounders(f, o.member)[0].email).toBe("ada@co.com");
    expect(gateFounders(f, o.member)[0].linkedin_url).toContain("linkedin.com");
    expect(membershipSummary(null).owner_access).toBe(false);
  });
});

describe("account / unsubscribe", () => {
  const future = new Date(Date.now()+864e5).toISOString();
  it("summary: subscription can unsubscribe, pass cannot", () => {
    const m = membershipSummary({plan:"month",status:"active",current_period_end:future});
    expect(m.member).toBe(true); expect(m.can_unsubscribe).toBe(true); expect(m.auto_renews).toBe(true);
    expect(m.manage_url).toBe("https://gumroad.com/library");
    const pass = membershipSummary({plan:"pass",status:"active",current_period_end:future});
    expect(pass.can_unsubscribe).toBe(false); expect(pass.auto_renews).toBe(false);
    expect(membershipSummary(null).status).toBe("none");
    expect(membershipSummary({plan:"month",status:"active",current_period_end:"2020-01-01"}).status).toBe("expired");
  });
  it("cancel falls back to Gumroad library without token", async () => {
    expect((await gumroadCancel({}, "sub1")).manage_url).toBe("https://gumroad.com/library");
    const ok = await gumroadCancel({GUMROAD_ACCESS_TOKEN:"t"}, "sub1", async () => ({ok:true,json:async()=>({success:true})}));
    expect(ok.cancelled).toBe(true);
    const bad = await gumroadCancel({GUMROAD_ACCESS_TOKEN:"t"}, "sub1", async () => ({ok:false,json:async()=>({})}));
    expect(bad.cancelled).toBe(false); expect(bad.manage_url).toContain("gumroad.com");
  });
  it("cancellation ping keeps access to period end; ended revokes", () => {
    const env={GUMROAD_SELLER_ID:"s"};
    const base={seller_id:"s",email:"a@b.com",sale_id:"1",subscription_id:"sub1",product_id:"kjepoi"};
    expect(gumroadEvent({...base,resource_name:"cancellation",cancelled:"true"},env).action).toBe("ignore");
    expect(gumroadEvent({...base,resource_name:"subscription_ended"},env).action).toBe("revoke");
  });
});

describe("gumroad featured listings", () => {
  const env = { GUMROAD_SELLER_ID: "s1",
    GUMROAD_JOB_POSTING_URL: "https://nokunato.gumroad.com/l/eplicant-job-posting",
    GUMROAD_COMPANY_LISTING_URL: "https://nokunato.gumroad.com/l/eplicant-company-listing" };
  it("builds checkout links carrying listing id", () => {
    const u = new URL(gumroadListingCheckoutUrl(env, "job", "job1", "a@b.com"));
    expect(u.searchParams.get("listing_type")).toBe("job");
    expect(u.searchParams.get("listing_id")).toBe("job1");
    expect(u.searchParams.get("wanted")).toBe("true");
  });
  it("grants only exact-price sales and revokes refunds", () => {
    const sale = { seller_id: "s1", email: "a@b.com", price: "2500", sale_id: "x1",
      resource_name: "sale", product_id: "jobprod1", url_params: { listing_type: "job", listing_id: "job1" } };
    expect(gumroadListingEvent(sale, env)).toMatchObject({ action: "grant", type: "job", id: "job1" });
    expect(gumroadListingEvent({ ...sale, price: "2400" }, env).action).toBe("ignore");
    expect(gumroadListingEvent({ ...sale, price: "2750" }, env).action).toBe("grant"); // tax on top
    expect(gumroadListingEvent({ ...sale, resource_name: "refund", refunded: "true" }, env).action).toBe("revoke");
    const company = { ...sale, price: "4900", url_params: { listing_type: "company", listing_id: "c1" } };
    expect(gumroadListingEvent(company, env)).toMatchObject({ action: "grant", type: "company" });
    expect(gumroadListingEvent({ ...sale, seller_id: "no" }, env).action).toBe("reject");
  });
});

describe("closed job gating", () => {
  it("strips apply link for everyone, member or featured, when closed", () => {
    const closed = {
      id: "j1", title: "PM", company: "Acme", apply_url: "https://a.co/apply",
      url: "https://a.co/apply", description: '<p><a href="https://a.co/apply">Apply</a></p>',
      clean_description: '<p><a href="https://a.co/apply">Apply</a></p>',
      archived_at: "2026-12-23T00:00:00Z", closed_at: "2026-12-23T00:00:00Z",
      is_featured: 1, featured_until: "2999-01-01", payment_status: "paid",
      apply_variants: [{ location: "Canada", url: "https://a.co/apply" }],
    };
    for (const member of [true, false]) {
      const gated = gateJob(closed, member);
      expect(gated.is_closed).toBe(true);
      expect(gated.apply_url).toBeNull();
      expect(gated.url).toBeNull();
      expect(gated.free_for_all).toBe(false);
      expect(gated.apply_variants[0].url).toBeNull();
      expect(gated.description).not.toContain("a.co/apply");
    }
  });
});
