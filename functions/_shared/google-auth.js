// Google Sign-In (OAuth 2.0 / OpenID Connect). Free: Google does not
// charge for OAuth sign-in; only a Google Cloud project + OAuth client
// are needed. Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (Pages secret).
export const googleEnabled = env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export function googleAuthUrl(env, origin, state, nonce) {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.searchParams.set('client_id', env.GOOGLE_CLIENT_ID);
  u.searchParams.set('redirect_uri', `${origin}/api/auth/google/callback`);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', 'openid email profile');
  u.searchParams.set('state', state);
  u.searchParams.set('nonce', nonce);
  u.searchParams.set('prompt', 'select_account');
  return u.toString();
}

const b64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')
  .padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const jsonPart = s => JSON.parse(new TextDecoder().decode(b64url(s)));

// Verify a Google ID token: RS256 signature against Google's JWKS,
// issuer, audience (our client ID), expiry, nonce and verified email.
export async function verifyGoogleIdToken(token, clientId, { nonce, fetchImpl = fetch, now = Date.now() } = {}) {
  const [h, p, sig] = String(token || '').split('.');
  if (!h || !p || !sig) throw new Error('Malformed ID token');
  const header = jsonPart(h), claims = jsonPart(p);
  if (header.alg !== 'RS256') throw new Error('Unexpected alg');
  const jwks = await (await fetchImpl('https://www.googleapis.com/oauth2/v3/certs')).json();
  const jwk = (jwks.keys || []).find(k => k.kid === header.kid);
  if (!jwk) throw new Error('Unknown signing key');
  const key = await crypto.subtle.importKey('jwk', jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key,
    b64url(sig), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw new Error('Bad signature');
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss))
    throw new Error('Bad issuer');
  if (claims.aud !== clientId) throw new Error('Bad audience');
  if (!claims.exp || claims.exp * 1000 <= now) throw new Error('Token expired');
  if (nonce && claims.nonce !== nonce) throw new Error('Bad nonce');
  if (!claims.email || claims.email_verified !== true) throw new Error('Email not verified');
  return { sub: claims.sub, email: claims.email.toLowerCase(), name: claims.name || null };
}

export async function exchangeGoogleCode(env, origin, code, fetchImpl = fetch) {
  const r = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${origin}/api/auth/google/callback`, grant_type: 'authorization_code',
    }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.id_token) throw new Error('Token exchange failed');
  return d.id_token;
}
