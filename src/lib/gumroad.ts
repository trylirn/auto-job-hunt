// Gumroad overlay checkout helpers.
//
// How gumroad.js actually behaves (verified against the live bundle at
// https://assets.gumroad.com/js/gumroad-bundle.js, Dec 2026):
// - A plain link to a Gumroad product page (no `wanted=true`) is turned
//   into an overlay: clicking opens the product page in an iframe modal
//   on our own page. Variant / frequency / email params are preserved.
// - `wanted=true` (or data-gumroad-overlay-checkout="true", which the
//   bundle rewrites to wanted=true) skips the overlay and navigates
//   straight to Gumroad checkout — the buyer leaves Eplicant.
// - There is NO supported post-purchase redirect back to the seller's
//   site, and the current bundle posts no order-complete message to the
//   parent page (only loaded/height/translations). Older integrations
//   listened for a `gumroad_order_complete` postMessage, so we still
//   listen for it defensively, but the reliable return path is polling
//   /api/auth/me until the Gumroad ping has granted membership, then
//   sending the buyer to /pricing?paid=1 ourselves.

export const GUMROAD_SCRIPT_SRC = "https://gumroad.com/js/gumroad.js";
export const PAID_RETURN_PATH = "/pricing?paid=1";

/** Load gumroad.js once. Safe to call repeatedly / during SSR. */
export function loadGumroadScript(doc: Document = document): void {
  if (typeof doc === "undefined") return;
  if (doc.querySelector(`script[src="${GUMROAD_SCRIPT_SRC}"]`)) return;
  const s = doc.createElement("script");
  s.src = GUMROAD_SCRIPT_SRC;
  s.async = true;
  doc.head.appendChild(s);
}

/**
 * Convert a direct-to-checkout Gumroad URL (wanted=true) into an overlay
 * URL: drop `wanted` so gumroad.js opens the product in its modal, keep
 * variant/frequency/plan, and prefill the signed-in email so the ping
 * grants membership to this account.
 */
export function overlayCheckoutUrl(base: string | null | undefined, email?: string | null): string | null {
  if (!base) return null;
  try {
    const u = new URL(base);
    if (!/(^|\.)gumroad\.com$/.test(u.hostname) && u.hostname !== "gum.co") return null;
    u.searchParams.delete("wanted");
    u.searchParams.delete("overlay"); // gumroad.js adds overlay=true itself
    if (email) u.searchParams.set("email", email);
    return u.toString();
  } catch {
    return null;
  }
}

/** True for a Gumroad order-complete postMessage (legacy/defensive). */
export function isGumroadOrderComplete(origin: string, data: unknown): boolean {
  let host: string;
  try { host = new URL(origin).hostname; } catch { return false; }
  if (!/(^|\.)gumroad\.com$/.test(host) && host !== "gum.co") return false;
  let payload: Record<string, unknown> | null = null;
  if (typeof data === "string") {
    try { payload = JSON.parse(data); } catch { return false; }
  } else if (data && typeof data === "object") {
    payload = data as Record<string, unknown>;
  }
  if (!payload) return false;
  return payload.postmessage === "gumroad_order_complete" || payload.type === "gumroad_order_complete";
}

export interface MembershipSnapshot {
  member?: boolean;
  current_period_end?: string | null;
}

/**
 * Did this checkout just activate/extend membership, compared with the
 * snapshot taken when the buyer clicked? An existing member renewing
 * must not "succeed" instantly — their period end has to move.
 */
export function membershipActivated(
  baseline: MembershipSnapshot | null,
  me: MembershipSnapshot | null | undefined,
): boolean {
  if (!me?.member) return false;
  if (!baseline?.member) return true;
  const before = baseline.current_period_end ? Date.parse(baseline.current_period_end) : NaN;
  const after = me.current_period_end ? Date.parse(me.current_period_end) : NaN;
  if (Number.isNaN(before) || Number.isNaN(after)) return false;
  return after > before;
}
