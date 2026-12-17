// Membership gating: apply links + founder contacts are members-only.
// Free tier keeps search, titles, descriptions and company profiles.
// Payments: Paystack (Nigeria). Prices are listed in USD; checkout charges
// USD when PAYSTACK_CURRENCY=USD (only if the Paystack account has USD
// enabled), otherwise NGN converted at PAYSTACK_USD_NGN_RATE, with
// per-item NGN overrides PAYSTACK_PRICE_<KEY>_NGN (major units).
export const PLANS = {
  week: { days: 7, usd: 6 },
  month: { days: 30, usd: 20 },
  quarter: { days: 90, usd: 40 },
};
export const SPONSORED = { days: 30, usd: 45 };

const stripLinks = (html) =>
  typeof html === "string"
    ? html.replace(/<a\s[^>]*href=["'](?:https?:|mailto:)[^"']*["'][^>]*>/gi, "<a>")
    : html;

/** Remove members-only fields from a job for non-members. */
export function gateJob(job, isMember) {
  if (!job || isMember) return job ? { ...job, members_only: false } : job;
  return {
    ...job,
    apply_url: null,
    url: null,
    external_id: null,
    description: stripLinks(job.description),
    clean_description: stripLinks(job.clean_description),
    members_only: true,
  };
}

/** Founder name/title stay public; email + LinkedIn are members-only. */
export function gateFounders(founders, isMember) {
  return (founders || []).map((f) =>
    isMember
      ? { ...f }
      : { ...f, email: null, email_label: null, linkedin_url: null, contact_locked: true },
  );
}

/**
 * Resolve the charge for an item key ('week'|'month'|'quarter'|'sponsored').
 * Returns { currency, amount } in minor units (cents/kobo), or null when
 * NGN conversion is not configured.
 */
export function paystackCharge(env = {}, key) {
  const usd = key === "sponsored" ? SPONSORED.usd : PLANS[key]?.usd;
  if (!usd) return null;
  const currency = String(env.PAYSTACK_CURRENCY || "NGN").toUpperCase();
  if (currency === "USD") return { currency, amount: usd * 100 };
  if (currency !== "NGN") return null;
  const override = Number(env[`PAYSTACK_PRICE_${key.toUpperCase()}_NGN`]);
  if (override > 0) return { currency, amount: Math.round(override * 100) };
  const rate = Number(env.PAYSTACK_USD_NGN_RATE);
  if (!(rate > 0)) return null;
  return { currency, amount: Math.round(usd * rate) * 100 };
}

export function checkoutEnabled(env = {}) {
  return Boolean(env.PAYSTACK_SECRET_KEY) &&
    ["week", "month", "quarter", "sponsored"].every((k) => paystackCharge(env, k));
}

/** Metadata we attach at initialize time; echoed back on webhook/verify. */
export function paystackGrant(data = {}) {
  if (data.status !== "success") return null;
  const meta = data.metadata || {};
  const email = String(data.customer?.email || meta.email || "").toLowerCase();
  if (!email || !data.reference) return null;
  if (meta.type === "membership" && PLANS[meta.plan]) {
    return { type: "membership", plan: meta.plan, email, reference: data.reference,
      amount: data.amount, currency: data.currency,
      customer_code: data.customer?.customer_code || null };
  }
  if (meta.type === "sponsored" && meta.listing_id) {
    return { type: "sponsored", listing_id: meta.listing_id, email,
      reference: data.reference, amount: data.amount, currency: data.currency };
  }
  return null;
}

/** Paystack webhook signature: HMAC-SHA512 hex of the raw body. */
export async function verifyPaystackSignature(secret, signature, body) {
  if (!secret || !signature) return false;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const expected = [...new Uint8Array(mac)].map((x) => x.toString(16).padStart(2, "0")).join("");
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}
