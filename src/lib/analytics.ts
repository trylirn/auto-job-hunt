export const CONSENT_KEY = "eplicant-consent-v1";
export const GA_MEASUREMENT_ID = "G-FJTL2TMEF2";

type Gtag = (...args: unknown[]) => void;

export function hasAnalyticsConsent(): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null");
    return !!saved?.analytics;
  } catch {
    return false;
  }
}

/**
 * Send a GA4 page_view only after analytics consent is granted.
 * The initial document load is already sent by gtag('config', ...) in
 * index.html; this covers consent granted after load and SPA route changes,
 * neither of which GA4 observes on its own.
 */
export function sendGaPageView(path?: string): boolean {
  if (!hasAnalyticsConsent()) return false;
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
