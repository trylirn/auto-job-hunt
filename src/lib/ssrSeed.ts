/**
 * SSR seed embedded by functions/_middleware.js on prerendered hub pages.
 *
 * createRoot() replaces the prerendered #root children with React's first
 * render. Without this seed that first render is the loading state —
 * generic heading, "0 live roles" — flashing over the correct count-first
 * SSR HTML until /api/jobs returns (and a JS-executing crawler such as
 * ChatGPT-User may read that 0). Hub pages read the seed synchronously so
 * their first render matches the SSR title/H1/first line; live data then
 * replaces it when it arrives.
 */
export interface SsrSeed {
  path: string;
  totalCount: number;
}

export function parseSsrSeed(text: string | null | undefined): SsrSeed | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as Partial<SsrSeed>;
    if (typeof parsed.path !== "string") return null;
    if (typeof parsed.totalCount !== "number" || !Number.isFinite(parsed.totalCount) || parsed.totalCount < 0) return null;
    return { path: parsed.path, totalCount: parsed.totalCount };
  } catch {
    return null;
  }
}

let cached: SsrSeed | null | undefined;

/**
 * Seeded total for `path`, or undefined when there is no seed or the seed
 * belongs to a different page (the script tag survives SPA navigation, so
 * the path check is what stops a stale count leaking onto another hub).
 */
export function getSsrTotalCount(path: string): number | undefined {
  if (cached === undefined) {
    cached = typeof document === "undefined"
      ? null
      : parseSsrSeed(document.getElementById("eplicant-ssr-seed")?.textContent);
  }
  return cached && cached.path === path ? cached.totalCount : undefined;
}
