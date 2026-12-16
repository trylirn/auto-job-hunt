import { snapshotFallback } from "./snapshotFallback";

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  try {
    const r = await fetch(path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
      ...init,
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d as any).error || `Request failed (${r.status})`);
    return d as T;
  } catch (e) {
    // D1 quota / API outage: public reads fall back to the static snapshot.
    const fb = await snapshotFallback<T>(path, init).catch(() => null);
    if (fb !== null) return fb;
    throw e;
  }
}
