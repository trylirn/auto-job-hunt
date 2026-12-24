import { snapshotFallback } from "./snapshotFallback";

// Clerk session token provider, set by ClerkBridge when Clerk is on.
let tokenGetter: (() => Promise<string | null>) | null = null;
export function setAuthTokenGetter(fn: (() => Promise<string | null>) | null) { tokenGetter = fn; }

const PUBLIC_READ = /^\/api\/(jobs|companies|categories|stats|hub-counts|combo-counts|locations|salary)(\?|$|\/)/;
const retryablePath = (path: string, init?: RequestInit) =>
  PUBLIC_READ.test(path) &&
  ((init?.method || "GET").toUpperCase() === "GET" || path.startsWith("/api/category-counts"));
const isSnapshot = (d: unknown) =>
  !!d && typeof d === "object" && (d as { snapshot?: unknown }).snapshot === true;
const retryUrl = (path: string) =>
  `${path}${path.includes("?") ? "&" : "?"}_live_retry=${Date.now()}`;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenGetter ? await tokenGetter().catch(() => null) : null;
  const r = await fetch(path, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(init?.headers || {}) },
    ...init,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const error = new Error((d as any).error || `Request failed (${r.status})`) as Error & { status?: number };
    error.status = r.status;
    throw error;
  }
  if (d === null && /^\/api\/posts\//.test(path)) {
    const fb = await snapshotFallback<T>(path, init).catch(() => null);
    if (fb !== null) return fb;
  }
  return d as T;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const first = await request<T>(path, init);
    // The API returns HTTP 200 with snapshot:true when D1 momentarily
    // errors. That stale 2,000-job sample must not silently replace live
    // counts after a transient deploy/D1 blip: retry live once first.
    if (isSnapshot(first) && retryablePath(path, init)) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      const second = await request<T>(retryUrl(path), init).catch(() => null);
      if (second !== null && !isSnapshot(second)) return second;
    }
    return first;
  } catch (e) {
    const status = (e as { status?: number })?.status;
    if (retryablePath(path, init) && (status === undefined || status === 429 || status >= 500)) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      try {
        const second = await request<T>(retryUrl(path), init);
        if (!isSnapshot(second)) return second;
        return second;
      } catch { /* fall through to snapshot */ }
    }
    if (status !== undefined && status >= 400 && status < 500 && status !== 429) throw e;
    // D1 quota / API outage: public reads fall back to the static snapshot.
    const fb = await snapshotFallback<T>(path, init).catch(() => null);
    if (fb !== null) return fb;
    throw e;
  }
}
