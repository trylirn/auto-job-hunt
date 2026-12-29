export const GA_MEASUREMENT_ID = "G-FJTL2TMEF2";

type Gtag = (...args: unknown[]) => void;

/**
 * Send a GA4 page_view for an SPA route change. Analytics storage is granted
 * by default in index.html (no consent banner), and the initial document load
 * is already sent by gtag('config', ...) there; this covers SPA route
 * changes, which GA4 does not observe on its own.
 */
export function sendGaPageView(path?: string): boolean {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (!gtag) return false;
  gtag("event", "page_view", {
    send_to: GA_MEASUREMENT_ID,
    page_path: path || window.location.pathname + window.location.search,
    page_location: window.location.href,
    page_title: document.title,
  });
  return true;
}

/** Funnel event (lock click, checkout click) — no PII, plan/what only. */
export function trackEvent(name: string, params: Record<string, string> = {}): boolean {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (!gtag) return false;
  gtag("event", name, { send_to: GA_MEASUREMENT_ID, ...params });
  return true;
}
