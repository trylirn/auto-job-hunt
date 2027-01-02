import { describe, it, expect } from "vitest";
// @ts-expect-error plain JS module
import { clerkEnabled, clerkIssuer, verifyClerkToken, clerkRequestUser } from "../../functions/_shared/clerk-auth.js";

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = (o: object) => b64url(new TextEncoder().encode(JSON.stringify(o)));

async function makeToken(claims: object) {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const head = enc({ alg: "RS256", kid: "test-kid", typ: "JWT" });
  const body = enc(claims);
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey,
    new TextEncoder().encode(`${head}.${body}`));
  return { token: `${head}.${body}.${b64url(sig)}`, jwk: { ...jwk, kid: "test-kid" } };
}

const pk = "pk_test_" + btoa("clerk.eplicant.com$").replace(/=+$/, "");
const env = { CLERK_PUBLISHABLE_KEY: pk, CLERK_SECRET_KEY: "sk_test_x" };
const now = Math.floor(Date.now() / 1000);
const claims = { iss: "https://clerk.eplicant.com", sub: "user_123", exp: now + 600, nbf: now - 10 };

describe("clerk auth", () => {
  it("enabled only with both keys; issuer derived from publishable key", () => {
    expect(clerkEnabled(env)).toBe(true);
    expect(clerkEnabled({ CLERK_PUBLISHABLE_KEY: pk })).toBe(false);
    expect(clerkEnabled({})).toBe(false);
    expect(clerkIssuer(env)).toBe("https://clerk.eplicant.com");
    expect(clerkIssuer({ CLERK_ISSUER: "https://x.example/" })).toBe("https://x.example");
    expect(clerkIssuer({ CLERK_PUBLISHABLE_KEY: "nope" })).toBeNull();
  });

  it("verifies a signed session JWT against JWKS", async () => {
    const { token, jwk } = await makeToken(claims);
    const fetchImpl = async () => ({ json: async () => ({ keys: [jwk] }) });
    const out = await verifyClerkToken(token, env, { fetchImpl });
    expect(out.sub).toBe("user_123");
  });

  it("rejects expired, wrong-issuer and tampered tokens", async () => {
    const fetchFor = (jwk: object) => async () => ({ json: async () => ({ keys: [jwk] }) });
    const expired = await makeToken({ ...claims, exp: now - 10 });
    await expect(verifyClerkToken(expired.token, env, { fetchImpl: fetchFor(expired.jwk) }))
      .rejects.toThrow(/expired/i);
    const wrongIss = await makeToken({ ...claims, iss: "https://evil.example" });
    await expect(verifyClerkToken(wrongIss.token, env, { fetchImpl: fetchFor(wrongIss.jwk) }))
      .rejects.toThrow(/issuer/i);
    const good = await makeToken(claims);
    const tampered = good.token.slice(0, -4) + "AAAA";
    await expect(verifyClerkToken(tampered, env, { fetchImpl: fetchFor(good.jwk) }))
      .rejects.toThrow();
  });

  it("resolves bearer token to user email via Backend API", async () => {
    const { token, jwk } = await makeToken(claims);
    const fetchImpl = async (url: string) => url.includes("jwks")
      ? { json: async () => ({ keys: [jwk] }) }
      : { ok: true, json: async () => ({
          id: "user_123", first_name: "Isaac", last_name: "Okunato",
          image_url: "https://img.example/a.png", primary_email_address_id: "e1",
          email_addresses: [{ id: "e1", email_address: "Isaac@Example.com", verification: { status: "verified" } }],
        }) };
    const req = new Request("https://eplicant.com/api/auth/me",
      { headers: { Authorization: `Bearer ${token}` } });
    const user = await clerkRequestUser(req, env, { fetchImpl });
    expect(user).toMatchObject({ clerk_id: "user_123", email: "isaac@example.com", display_name: "Isaac Okunato" });
  });

  it("returns null without keys or bearer token (legacy fallback)", async () => {
    const req = new Request("https://eplicant.com/api/auth/me");
    expect(await clerkRequestUser(req, env)).toBeNull();
    const req2 = new Request("https://eplicant.com/api/auth/me",
      { headers: { Authorization: "Bearer x.y.z" } });
    expect(await clerkRequestUser(req2, {})).toBeNull();
  });
});
