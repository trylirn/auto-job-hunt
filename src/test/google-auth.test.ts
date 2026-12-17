// @ts-expect-error plain JS shared module
import { googleEnabled, googleAuthUrl, verifyGoogleIdToken } from "../../functions/_shared/google-auth.js";
import { describe, expect, it } from "vitest";

const b64url = (b: Uint8Array | string) => btoa(typeof b === "string" ? b : String.fromCharCode(...b))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function makeToken(claims: Record<string, unknown>) {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const head = b64url(JSON.stringify({ alg: "RS256", kid: "test-kid" }));
  const body = b64url(JSON.stringify(claims));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey,
    new TextEncoder().encode(`${head}.${body}`));
  const fetchImpl = async () => ({ json: async () => ({ keys: [{ ...jwk, kid: "test-kid" }] }) });
  return { token: `${head}.${body}.${b64url(new Uint8Array(sig))}`, fetchImpl };
}
const base = { iss: "https://accounts.google.com", aud: "cid", exp: 9999999999,
  sub: "123", email: "A@Example.com", email_verified: true, name: "A", nonce: "n1" };

describe("google sso", () => {
  it("enabled only with both env values; auth url carries redirect/state/nonce", () => {
    expect(googleEnabled({})).toBe(false);
    expect(googleEnabled({ GOOGLE_CLIENT_ID: "cid" })).toBe(false);
    expect(googleEnabled({ GOOGLE_CLIENT_ID: "cid", GOOGLE_CLIENT_SECRET: "s" })).toBe(true);
    const u = new URL(googleAuthUrl({ GOOGLE_CLIENT_ID: "cid" }, "https://eplicant.com", "st", "n1"));
    expect(u.searchParams.get("redirect_uri")).toBe("https://eplicant.com/api/auth/google/callback");
    expect(u.searchParams.get("scope")).toBe("openid email profile");
    expect(u.searchParams.get("state")).toBe("st");
  });
  it("verifies a signed ID token and normalises email", async () => {
    const { token, fetchImpl } = await makeToken(base);
    await expect(verifyGoogleIdToken(token, "cid", { nonce: "n1", fetchImpl }))
      .resolves.toEqual({ sub: "123", email: "a@example.com", name: "A" });
  });
  it("rejects wrong audience, nonce and unverified email", async () => {
    for (const claims of [{ ...base, aud: "other" }, { ...base, email_verified: false }]) {
      const { token, fetchImpl } = await makeToken(claims);
      await expect(verifyGoogleIdToken(token, "cid", { nonce: "n1", fetchImpl })).rejects.toThrow();
    }
    const { token, fetchImpl } = await makeToken(base);
    await expect(verifyGoogleIdToken(token, "cid", { nonce: "nope", fetchImpl })).rejects.toThrow();
  });
});
