// Paywall removed (Isaac, 2026-12-31): full job descriptions, apply
// links and founder/HR contacts are free for everyone, signed in or
// not. Membership code stays dormant (existing $6 pass holders keep
// unlimited resume checks for their paid period; resume check is the
// only paid job-seeker product: 2 free checks, then $6 one-time).
// Closed jobs still show no apply link to anyone.
// Membership payments: Gumroad (USD checkout; pricing buttons link to
// GUMROAD_PRODUCT_URL, grants arrive via the /api/gumroad/ping webhook).
// Sponsored listings remain Paystack: USD when PAYSTACK_CURRENCY=USD
// (only if the Paystack account has USD enabled), otherwise NGN
// converted at PAYSTACK_USD_NGN_RATE, with per-item NGN overrides
// PAYSTACK_PRICE_<KEY>_NGN (major units).
export const PLANS = {
  pass: { days: 30, usd: 6, one_time: true },
  month: { days: 30, usd: 20 },
  quarter: { days: 90, usd: 40 },
};
export const SPONSORED = { days: 30, usd: 49 };
export const LISTINGS = {
  job: { days: 30, usd: 25, env: "GUMROAD_JOB_POSTING_URL", idEnv: "GUMROAD_JOB_POSTING_PRODUCT_ID" },
  company: { days: 30, usd: 49, env: "GUMROAD_COMPANY_LISTING_URL", idEnv: "GUMROAD_COMPANY_LISTING_PRODUCT_ID" },
  // Paid featured event (Isaac 2026-12-29): $25, pinned top + always
  // visible on /events for 30 days. Sold on the existing Eplicant
  // Gumroad account (nokunato); until a dedicated event product URL is
  // set, checkout falls back to the $25 job-posting product on that
  // same account and listing_type=event distinguishes the ping.
  event: { days: 30, usd: 25, env: "GUMROAD_EVENT_LISTING_URL", idEnv: "GUMROAD_EVENT_LISTING_PRODUCT_ID", fallbackEnv: "GUMROAD_JOB_POSTING_URL" },
};

/** Permanent owner whitelist: full member access, no subscription.
 * Override/extend via OWNER_ACCESS_EMAILS (comma-separated) in env. */
export const OWNER_ACCESS_EMAILS = ["nokunato@gmail.com"];
export function isOwnerAccess(email, env = {}) {
  const configured = String(env.OWNER_ACCESS_EMAILS || "")
    .split(/[\s,;]+/).map((v) => v.trim().toLowerCase()).filter(Boolean);
  const allowed = configured.length ? configured : OWNER_ACCESS_EMAILS;
  return allowed.includes(String(email || "").trim().toLowerCase());
}
export function ownerAccessSummary(env = {}) {
  return { member: true, owner_access: true, plan: "owner", status: "owner",
    current_period_end: null, auto_renews: false, can_unsubscribe: false,
    manage_url: gumroadManageUrl(env) };
}

const stripLinks = (html) =>
  typeof html === "string"
    ? html
        .replace(/<a\s[^>]*href=["'](?:https?:|mailto:)[^"']*["'][^>]*>/gi, "<a>")
        .replace(/\[([^\]]+)\]\((?:https?:\/\/|mailto:)[^)\s]+\)/g, "$1")
        .replace(/\b(?:https?:\/\/|www\.)[^\s<]+/gi, "")
    : html;

/**
 * A job the employer paid $25 to feature (Gumroad grant sets
 * payment_status='paid', is_featured=1, featured_until=+30 days;
 * refund clears all three) is free for everyone until featured_until.
 * Featured-but-unpaid and paid-but-expired jobs stay members-only.
 */
export function isPaidFeaturedFree(job, now = Date.now()) {
  if (!job || job.payment_status !== "paid") return false;
  if (!(job.is_featured === true || job.is_featured === 1)) return false;
  if (!job.featured_until) return false;
  // D1 datetime() is UTC "YYYY-MM-DD HH:MM:SS" with no zone marker.
  const raw = String(job.featured_until).trim().replace(" ", "T");
  const end = Date.parse(/(Z|[+-]\d{2}:?\d{2})$/i.test(raw) ? raw : `${raw}Z`);
  return Number.isFinite(end) && end > now;
}

/** Remove members-only fields from a job for non-members, unless the
 * employer paid to feature it (then it is free for all, see above).
 * payment_status is an internal gating input, never sent to clients;
 * free_for_all is the public flag. */
/** Only http(s)/mailto apply targets may reach the client: a stored
 * javascript:/data: apply_url (user submission or feed) would execute
 * in the eplicant.com origin on click. */
export function safeApplyUrl(v) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return /^(https?:\/\/|mailto:)/i.test(s) ? s : null;
}

export function gateJob(job, isMember, now = Date.now()) {
  if (!job) return job;
  const { payment_status: _paymentStatus, ...rest0 } = job;
  const rest = { ...rest0, apply_url: safeApplyUrl(job.apply_url), url: safeApplyUrl(job.url),
    apply_variants: Array.isArray(job.apply_variants)
      ? job.apply_variants.map((v) => ({ ...v, url: safeApplyUrl(v?.url) }))
      : job.apply_variants ?? null };
  const closed = job.payment_status !== "pending" &&
    (!!job.archived_at ||
      (!!job.apply_before_date &&
        String(job.apply_before_date).slice(0, 10) < new Date(now).toISOString().slice(0, 10)));
  if (closed) {
    // Closed (kept 20 days for reference): no apply link for anyone,
    // member or featured; similar live jobs replace it on the page.
    return {
      ...rest,
      apply_url: null, url: null, external_id: null,
      apply_variants: Array.isArray(job.apply_variants)
        ? job.apply_variants.map((v) => ({ location: v.location ?? null, url: null }))
        : job.apply_variants ?? null,
      description: stripLinks(job.description),
      clean_description: stripLinks(job.clean_description),
      members_only: false, free_for_all: false, is_closed: true,
    };
  }
  const freeForAll = isPaidFeaturedFree(job, now);
  return { ...rest, members_only: false, free_for_all: freeForAll, description_truncated: false };
}

/** Contacts free for everyone (paywall removed 2026-12-31). */
export function gateFounders(founders, isMember) {
  return (founders || []).map((f) => ({ ...f, contact_locked: false }));
}
export const gateContacts = gateFounders;

/** Directory LIST shape: names/titles only. The list endpoint returns
 * up to 45,000 companies in one unauthenticated response, so including
 * email/LinkedIn there is a one-request bulk harvest of every founder
 * and HR contact. Full contacts stay on the single-company page. */
export function contactSummary(list) {
  return (list || []).map((f) => ({
    name: f?.name || null, title: f?.title || null,
    email_label: f?.email_label || null, contact_locked: false,
  }));
}

/**
 * Resolve the charge for an item key ('pass'|'month'|'quarter'|'sponsored').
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

/** Sponsored checkout (Paystack) is live only with secret + a price. */
export function paystackEnabled(env = {}) {
  return Boolean(env.PAYSTACK_SECRET_KEY) && Boolean(paystackCharge(env, "sponsored"));
}

/* ------------------------------------------------------------- Gumroad
 * Membership is sold on Gumroad so buyers see USD at checkout.
 * Env: GUMROAD_PRODUCT_URL + GUMROAD_SELLER_ID (set in wrangler.toml
 * [vars]; seller verified on every ping), optional per-plan product
 * URLs GUMROAD_PRODUCT_URL_MONTH/QUARTER, tier-name overrides
 * GUMROAD_VARIANT_MONTH/QUARTER (default "Member" — the live Gumroad
 * product has one Member tier, monthly $20 / quarterly $40; checkout
 * links add monthly=true / quarterly=true to preselect frequency), optional
 * GUMROAD_PRODUCT_ID filter and GUMROAD_PING_SECRET (?secret= on the
 * ping URL; Gumroad pings are unsigned, so set this).
 * The $6 7-day pass is a separate one-time Gumroad product (no
 * auto-renew): set GUMROAD_PASS_URL to its product URL once created
 * (placeholder in wrangler.toml until then; pass card stays disabled)
 * and optionally GUMROAD_PASS_PRODUCT_ID so its pings pass the
 * product filter. Buyers then subscribe monthly or buy another pass. */
export const GUMROAD_VARIANTS = { month: "Member", quarter: "Member" };
const GUMROAD_FREQUENCY = { month: "monthly", quarter: "quarterly" };

export function gumroadProductUrl(env = {}, plan) {
  const raw = plan === "pass"
    ? env.GUMROAD_PASS_URL || env.GUMROAD_PRODUCT_URL_PASS
    : env[`GUMROAD_PRODUCT_URL_${String(plan || "").toUpperCase()}`] || env.GUMROAD_PRODUCT_URL;
  try {
    const u = new URL(raw);
    return u.protocol === "https:" ? u.toString() : null;
  } catch { return null; }
}

export const GUMROAD_MANAGE_URL = "https://gumroad.com/library";
export function gumroadManageUrl(env = {}) {
  try { const u=new URL(env.GUMROAD_MANAGE_URL||GUMROAD_MANAGE_URL); return u.protocol==="https:"?u.toString():GUMROAD_MANAGE_URL; }
  catch { return GUMROAD_MANAGE_URL; }
}
/** Account-page view of a membership row (null = never subscribed). */
export function membershipSummary(row, env = {}, now = Date.now()) {
  const end = row?.current_period_end ? Date.parse(String(row.current_period_end).replace(' ','T').replace(/Z$/,'')+'Z') : NaN;
  const active = !!row && row.status === 'active' && end > now;
  const plan = row?.plan || null;
  return { member: active, owner_access: false, plan, status: !row ? 'none' : active ? 'active' : (row.status==='active'?'expired':row.status),
    current_period_end: row?.current_period_end || null,
    auto_renews: active && !!plan && !PLANS[plan]?.one_time,
    can_unsubscribe: active && !!plan && !PLANS[plan]?.one_time,
    manage_url: gumroadManageUrl(env) };
}
/** Try Gumroad API cancel when token+subscription known; else deep link.
 * Gumroad documents no seller cancel endpoint, so failure falls back. */
export async function gumroadCancel(env = {}, subscriptionId, fetchFn = fetch) {
  const manage_url = gumroadManageUrl(env);
  if (!env.GUMROAD_ACCESS_TOKEN || !subscriptionId)
    return { cancelled:false, manage_url, reason:'manage_on_gumroad' };
  try {
    const r = await fetchFn(`https://api.gumroad.com/v2/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
      { method:'PUT', body:new URLSearchParams({access_token:env.GUMROAD_ACCESS_TOKEN}) });
    const d = await r.json().catch(()=>({}));
    if (r.ok && d.success !== false) return { cancelled:true, manage_url };
  } catch {}
  return { cancelled:false, manage_url, reason:'api_unavailable' };
}

export function gumroadEnabled(env = {}) {
  // Subscriptions gate the storefront; the pass enables separately
  // once GUMROAD_PASS_URL is set (its card checks checkout_url).
  return Boolean(env.GUMROAD_SELLER_ID) &&
    ["month", "quarter"].every((k) => gumroadProductUrl(env, k));
}

/** Direct-to-checkout Gumroad link: wanted + variant + email prefill. */
export function gumroadCheckoutUrl(env = {}, plan, email) {
  const base = gumroadProductUrl(env, plan);
  if (!base || !PLANS[plan]) return null;
  const u = new URL(base);
  u.searchParams.set("wanted", "true");
  const variant = env[`GUMROAD_VARIANT_${plan.toUpperCase()}`] || GUMROAD_VARIANTS[plan];
  if (variant) u.searchParams.set("variant", variant);
  if (GUMROAD_FREQUENCY[plan]) u.searchParams.set(GUMROAD_FREQUENCY[plan], "true");
  u.searchParams.set("plan", plan); // echoed back in ping url_params
  if (email) u.searchParams.set("email", email);
  return u.toString();
}

export function gumroadListingUrl(env = {}, type) {
  const cfg = LISTINGS[type]; if (!cfg) return null;
  try { const u = new URL(env[cfg.env] || (cfg.fallbackEnv && env[cfg.fallbackEnv])); return u.protocol === "https:" ? u.toString() : null; }
  catch { return null; }
}
export function gumroadListingEnabled(env = {}, type) {
  return Boolean(env.GUMROAD_SELLER_ID && gumroadListingUrl(env, type));
}
export function gumroadListingCheckoutUrl(env = {}, type, id, email) {
  const base = gumroadListingUrl(env, type); if (!base || !id) return null;
  const u = new URL(base);
  u.searchParams.set("wanted", "true");
  u.searchParams.set("listing_type", type);
  u.searchParams.set("listing_id", id);
  if (email) u.searchParams.set("email", email);
  return u.toString();
}
/** Classify a Gumroad listing sale/refund. Price + seller + our listing_id are required. */
export function gumroadListingEvent(data = {}, env = {}) {
  const params = data.url_params || {};
  const type = params.listing_type || data.listing_type;
  const id = params.listing_id || data.listing_id;
  if (!LISTINGS[type] || !id) return null;
  const resource = String(data.resource_name || "sale").toLowerCase();
  const email = String(data.email || data.user_email || "").trim().toLowerCase();
  const base = { type, id: String(id), email, sale_id: data.sale_id || null,
    product_id: data.product_id || null, resource_name: resource,
    event_key: `listing:${resource}:${data.sale_id || data.order_number || id}` };
  if (!env.GUMROAD_SELLER_ID || String(data.seller_id || "") !== String(env.GUMROAD_SELLER_ID))
    return { ...base, action: "reject", reason: "seller_mismatch" };
  const expectedId = env[LISTINGS[type].idEnv];
  if (!data.product_id)
    return { ...base, action: "ignore", reason: "no_product" };
  if (expectedId && String(data.product_id) !== String(expectedId))
    return { ...base, action: "ignore", reason: "other_product" };
  if (truthy(data.test)) return { ...base, action: "ignore", reason: "test" };
  // >=, not ==: Gumroad may add VAT/tax on top of the product price
  // depending on buyer region, and that ping must still publish.
  // Underpayment (cheaper product / discount) never grants.
  if (!(Number(data.price) >= LISTINGS[type].usd * 100))
    return { ...base, action: "ignore", reason: "amount_mismatch" };
  if (resource === "refund" || truthy(data.refunded) || ((resource === "dispute" || truthy(data.disputed)) && !truthy(data.dispute_won)))
    return { ...base, action: "revoke", reason: resource };
  if (resource === "sale" || resource === "dispute_won") return { ...base, action: "grant" };
  return { ...base, action: "ignore", reason: "unhandled_resource" };
}

const truthy = (v) => v === true || v === "true" || v === "1";

/** Parse a Gumroad ping body (form-encoded, bracketed nested keys; JSON tolerated). */
export function parseGumroadPing(body, contentType = "") {
  if (String(contentType).includes("application/json")) {
    try { return JSON.parse(body) || {}; } catch { return {}; }
  }
  const out = {};
  for (const [k, v] of new URLSearchParams(body)) {
    const m = k.match(/^([^[]+)\[([^\]]*)\]$/);
    if (m) { (out[m[1]] ||= {})[m[2]] = v; } else out[k] = v;
  }
  return out;
}

const variantText = (data) => {
  const v = data.variants;
  if (!v) return "";
  if (typeof v === "string") return v;
  return Object.values(v).join(" ");
};

/** Plan from variant/tier first, then exact USD price, recurrence, url_params. */
export function gumroadPlan(data = {}) {
  const text = [variantText(data), data.product_name || ""].join(" ").toLowerCase();
  if (/\b(pass|resume|7[\s-]*days?|one[\s-]*time|weekly|1\s*week)\b/.test(text) || Number(data.price) === PLANS.pass.usd * 100) return "pass";
  if (/\b(quarter|3\s*months?|90\s*days?)\b/.test(text)) return "quarter";
  if (/\b(month|30\s*days?)\b/.test(text)) return "month";
  // Recurrence + our checkout hint beat price: discounts/tax change the
  // amount paid (e.g. quarter discounted to $20 must not grant month).
  const rec = String(data.recurrence || "").toLowerCase();
  if (rec === "quarterly") return "quarter";
  if (rec === "monthly") return "month";
  const hinted = data.url_params?.plan;
  if (PLANS[hinted]) return hinted;
  const price = Number(data.price);
  const byPrice = Object.entries(PLANS).find(([, p]) => p.usd * 100 === price);
  return byPrice ? byPrice[0] : null;
}

/**
 * Classify a ping after seller verification. Returns
 * { action: 'grant'|'revoke'|'ignore'|'reject', reason?, email, plan,
 *   sale_id, subscription_id, product_id, resource_name, event_key }.
 * 'reject' = seller/product mismatch (403); 'ignore' = ack with 200.
 */
export function gumroadEvent(data = {}, env = {}) {
  const resource = String(data.resource_name || "sale").toLowerCase();
  const email = String(data.email || data.user_email || "").trim().toLowerCase();
  const base = { email, plan: gumroadPlan(data), sale_id: data.sale_id || null,
    subscription_id: data.subscription_id || null, product_id: data.product_id || null,
    resource_name: resource,
    event_key: `${resource}:${data.sale_id || data.subscription_id || data.order_number || ""}` };
  if (!env.GUMROAD_SELLER_ID || String(data.seller_id || "") !== String(env.GUMROAD_SELLER_ID))
    return { ...base, action: "reject", reason: "seller_mismatch" };
  // Known Eplicant products always pass: previously only the pass ID
  // was configured, so membership (kjepoi) pings were ignored as
  // other_product and buyers stayed locked after paying.
  const productIds = [...new Set([env.GUMROAD_PRODUCT_ID, env.GUMROAD_PASS_PRODUCT_ID,
    env.GUMROAD_JOB_POSTING_PRODUCT_ID, env.GUMROAD_COMPANY_LISTING_PRODUCT_ID,
    env.GUMROAD_EVENT_LISTING_PRODUCT_ID,
    "kjepoi", "ykfcvy"].filter(Boolean).map(String))];
  if (!data.product_id || !productIds.includes(String(data.product_id)))
    return { ...base, action: "ignore", reason: "other_product" };
  if (truthy(data.test)) return { ...base, action: "ignore", reason: "test" };
  if (!email) return { ...base, action: "ignore", reason: "no_email" };
  const refunded = resource === "refund" || truthy(data.refunded);
  const disputed = (resource === "dispute" || truthy(data.disputed)) && !truthy(data.dispute_won);
  const ended = resource === "subscription_ended";
  const cancelled = resource === "cancellation" || truthy(data.cancelled);
  if (refunded || disputed || ended)
    return { ...base, action: "revoke", reason: refunded ? "refund" : disputed ? "dispute" : "ended" };
  // Cancellation requested: Gumroad keeps access to period end, then
  // sends subscription_ended. Do not revoke early.
  if (cancelled) return { ...base, action: "ignore", reason: "cancel_pending_period_end" };
  if (resource === "sale" || resource === "dispute_won") {
    if (!base.plan) return { ...base, action: "ignore", reason: "unknown_plan" };
    return { ...base, action: "grant" };
  }
  return { ...base, action: "ignore", reason: "unhandled_resource" };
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
