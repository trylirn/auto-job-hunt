// Membership gating: apply links + founder contacts are members-only.
// Free tier keeps search, titles, descriptions and company profiles.
export const PLANS = {
  week: { days: 7, amount: 600, env: "POLAR_CHECKOUT_WEEK" },
  month: { days: 30, amount: 2000, env: "POLAR_CHECKOUT_MONTH" },
  quarter: { days: 90, amount: 4000, env: "POLAR_CHECKOUT_QUARTER" },
};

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

export function planFromPolar(data = {}) {
  const meta = data.metadata || data.checkout?.metadata || {};
  if (PLANS[meta.plan]) return meta.plan;
  const name = `${data.product?.name || ""} ${data.product_name || ""}`.toLowerCase();
  if (/3\s*month|quarter/.test(name)) return "quarter";
  if (/week/.test(name)) return "week";
  if (/month/.test(name)) return "month";
  const amount = data.amount ?? data.total_amount ?? data.price?.price_amount;
  for (const [plan, cfg] of Object.entries(PLANS)) if (amount === cfg.amount) return plan;
  const interval = data.recurring_interval || data.product?.recurring_interval;
  if (interval === "week") return "week";
  if (interval === "month") return "month";
  return "month";
}

export function polarGrant(event) {
  const type = event?.type || "";
  if (!/^(subscription\.(created|active|updated)|order\.paid|checkout\.updated)$/.test(type)) return null;
  const d = event.data || {};
  if (type === "checkout.updated" && d.status !== "succeeded") return null;
  if (type.startsWith("subscription.") && d.status && !["active", "trialing"].includes(d.status)) return null;
  const email = (d.customer?.email || d.user?.email || d.customer_email || "").toLowerCase();
  if (!email) return null;
  const plan = planFromPolar(d);
  const end = d.current_period_end || d.ends_at ||
    new Date(Date.now() + PLANS[plan].days * 864e5).toISOString();
  return {
    email, plan, current_period_end: end,
    polar_customer_id: d.customer_id || d.customer?.id || null,
    polar_subscription_id: type.startsWith("subscription.") ? d.id : d.subscription_id || null,
  };
}

const b64ToBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const bytesToB64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b)));

/** Standard Webhooks signature check (Polar uses this scheme). */
export async function verifyPolarSignature(secret, headers, body) {
  if (!secret) return false;
  const id = headers.get("webhook-id");
  const ts = headers.get("webhook-timestamp");
  const sig = headers.get("webhook-signature") || "";
  if (!id || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const keyBytes = secret.startsWith("whsec_") ? b64ToBytes(secret.slice(6)) : new TextEncoder().encode(secret);
  const key = await crypto.subtle.importKey("raw", keyBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  const expected = bytesToB64(mac);
  return sig.split(" ").some((part) => part.split(",").pop() === expected);
}
