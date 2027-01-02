// Clerk auth (replaces the home-grown Google/password auth once keys
// are set; until then the existing auth keeps working as fallback).
// Env: CLERK_PUBLISHABLE_KEY (public, wrangler.toml [vars]),
// CLERK_SECRET_KEY (Pages secret, never in code), optional
// CLERK_ISSUER override (else derived from the publishable key).
// Google SSO is enabled inside Clerk (Dashboard -> SSO connections
// -> Google), so no Google OAuth client is needed on our side.
export const clerkEnabled = (env = {}) =>
  Boolean(env.CLERK_PUBLISHABLE_KEY && env.CLERK_SECRET_KEY);

/** Publishable keys are pk_(test|live)_<base64 of "<frontend-api>$">. */
export function clerkIssuer(env = {}) {
  if (env.CLERK_ISSUER) return String(env.CLERK_ISSUER).replace(/\/$/, "");
  const m = String(env.CLERK_PUBLISHABLE_KEY || "").match(/^pk_(?:test|live)_(.+)$/);
  if (!m) return null;
  try {
    const host = atob(m[1].replace(/-/g, "+").replace(/_/g, "/")).replace(/\$$/, "");
    return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
  } catch { return null; }
}

// JWKS cache: fetching it on every authenticated request made each
// /api call depend on (and hammer) Clerk's frontend API. Cache per
// issuer for an hour; an unknown kid forces one refetch (key rotation).
const jwksCache = new Map();
async function clerkJwk(issuer, kid, fetchImpl, force = false) {
  const hit = jwksCache.get(issuer);
  let keys = !force && hit && Date.now() - hit.at < 3600_000 ? hit.keys : null;
  if (!keys || !keys.some((k) => k.kid === kid)) {
    const jwks = await (await fetchImpl(`${issuer}/.well-known/jwks.json`)).json();
    keys = jwks.keys || [];
    jwksCache.set(issuer, { at: Date.now(), keys });
  }
  return keys.find((k) => k.kid === kid);
}

const b64url = (s) => Uint8Array.from(
  atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")),
  (c) => c.charCodeAt(0));
const jsonPart = (s) => JSON.parse(new TextDecoder().decode(b64url(s)));

/**
 * Verify a Clerk session JWT: RS256 signature against the instance
 * JWKS, issuer, expiry/not-before. Returns claims (sub = Clerk user
 * id). Email is NOT in the default session token, so callers fetch
 * the user from the Backend API with the secret key (clerkUser).
 */
export async function verifyClerkToken(token, env = {}, { fetchImpl = fetch, now = Date.now() } = {}) {
  const issuer = clerkIssuer(env);
  if (!issuer) throw new Error("Clerk not configured");
  const [h, p, sig] = String(token || "").split(".");
  if (!h || !p || !sig) throw new Error("Malformed token");
  const header = jsonPart(h), claims = jsonPart(p);
  if (header.alg !== "RS256") throw new Error("Unexpected alg");
  const verifyWith = async (jwk) => {
    const key = await crypto.subtle.importKey("jwk", jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return crypto.subtle.verify("RSASSA-PKCS1-v1_5", key,
      b64url(sig), new TextEncoder().encode(`${h}.${p}`));
  };
  let jwk = await clerkJwk(issuer, header.kid, fetchImpl);
  if (!jwk) throw new Error("Unknown signing key");
  let ok = await verifyWith(jwk);
  if (!ok) {
    // Cached key may be stale (rotation reusing a kid): refetch once.
    const fresh = await clerkJwk(issuer, header.kid, fetchImpl, true);
    if (fresh && fresh !== jwk) ok = await verifyWith(fresh);
  }
  if (!ok) throw new Error("Bad signature");
  if (claims.iss !== issuer) throw new Error("Bad issuer");
  if (!claims.exp || claims.exp * 1000 <= now) throw new Error("Token expired");
  if (claims.nbf && claims.nbf * 1000 > now + 60_000) throw new Error("Token not yet valid");
  if (!claims.sub) throw new Error("No subject");
  return claims;
}

/** Fetch the Clerk user (email/name/avatar) via the Backend API. */
export async function clerkUser(env = {}, userId, { fetchImpl = fetch } = {}) {
  const r = await fetchImpl(`https://api.clerk.com/v1/users/${encodeURIComponent(userId)}`,
    { headers: { Authorization: `Bearer ${env.CLERK_SECRET_KEY}` } });
  if (!r.ok) throw new Error("Clerk user lookup failed");
  const u = await r.json();
  const primary = (u.email_addresses || []).find((e) => e.id === u.primary_email_address_id)
    || (u.email_addresses || [])[0];
  const email = String(primary?.email_address || "").toLowerCase();
  if (!email) throw new Error("Clerk user has no email");
  // Identity is keyed by email (memberships, owner whitelist), so an
  // unverified address must never resolve to an account: registering
  // someone else's email in Clerk would otherwise impersonate them
  // (incl. the owner). Google SSO addresses arrive verified.
  if (primary?.verification?.status !== "verified")
    throw new Error("Clerk email not verified");
  return {
    clerk_id: u.id,
    email,
    display_name: [u.first_name, u.last_name].filter(Boolean).join(" ") || null,
    avatar_url: u.image_url || null,
  };
}

/**
 * Resolve `Authorization: Bearer <clerk-jwt>` to a user, or null when
 * Clerk is not configured / no bearer token. Throws on a bad token so
 * callers can treat it as signed-out rather than falling through.
 */
export async function clerkRequestUser(request, env = {}, opts = {}) {
  if (!clerkEnabled(env)) return null;
  const m = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  // Fallback: Clerk's __session cookie (same JWT) so plain same-origin
  // pages like /admin-enrich.html work without loading Clerk JS.
  const cookie = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)__session=([^;]+)/);
  const token = m ? m[1] : (cookie ? decodeURIComponent(cookie[1]) : null);
  if (!token) return null;
  const claims = await verifyClerkToken(token, env, opts);
  // A JWT template may include email; trust it only post-verification
  // AND when the template asserts the address is verified.
  if (claims.email && claims.email_verified === true) return {
    clerk_id: claims.sub, email: String(claims.email).toLowerCase(),
    display_name: claims.name || null, avatar_url: claims.image_url || null,
  };
  return clerkUser(env, claims.sub, opts);
}
