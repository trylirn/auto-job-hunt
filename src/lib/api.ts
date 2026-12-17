import { snapshotFallback } from "./snapshotFallback";

// Clerk session token provider, set by ClerkBridge when Clerk is on.
let tokenGetter: (() => Promise<string | null>) | null = null;
export function setAuthTokenGetter(fn: (() => Promise<string | null>) | null) { tokenGetter = fn; }

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const token = tokenGetter ? await tokenGetter().catch(() => null) : null;
    const r = await fetch(path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers || {}) },
      ...init,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d as any).error || `Request failed (${r.status})`);
    // A cached/D1-miss null for a guide slug still resolves via the
    // static blog fallback (see functions/_shared/posts-fallback.js).
    if (d === null && /^\/api\/posts\//.test(path)) {
      const fb = await snapshotFallback<T>(path, init).catch(() => null);
      if (fb !== null) return fb;
    }
    return d as T;
  } catch (e) {
    // D1 quota / API outage: public reads fall back to the static snapshot.
    const fb = await snapshotFallback<T>(path, init).catch(() => null);
    if (fb !== null) return fb;
    throw e;
  }
}
