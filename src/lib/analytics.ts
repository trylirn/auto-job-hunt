export const GA_MEASUREMENT_ID = "G-FJTL2TMEF2";

/** Saved opt-in/opt-out choice (EEA/UK/CH banner). The old v1 key is ignored. */
export const CONSENT_KEY = "eplicant-consent-v2";
/** Acknowledgement of the dismiss-only notice shown outside EEA/UK/CH. */
export const COOKIE_NOTICE_ACK_KEY = "eplicant-cookie-notice-ack";

type Gtag = (...args: unknown[]) => void;

function gtagFn(): Gtag | undefined {
  return (window as unknown as { gtag?: Gtag }).gtag;
}

/** The saved banner choice, or null if none/invalid. */
export function readSavedConsent(): { analytics: boolean } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CONSENT_KEY) || "null");
    if (saved && typeof saved.analytics === "boolean") {
      return { analytics: saved.analytics };
    }
  } catch {
    /* storage unavailable or corrupt: treat as no saved choice */
  }
  return null;
}

/**
 * Apply an analytics choice to Google Consent Mode. Advertising storage,
 * ad user data and ad personalisation always stay denied until third-party
 * ads and a certified CMP are in place.
 */
export function applyAnalyticsConsent(analytics: boolean): void {
  gtagFn()?.("consent", "update", {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
}

/**
 * Send a GA4 page_view for an SPA route change. Region defaults in
 * index.html govern Google's own storage (denied in EEA/UK/CH until opt-in,
 * granted elsewhere); the initial document load is sent by
 * gtag('config', ...) there, and this covers SPA route changes, which GA4
 * does not observe on its own. A saved opt-out suppresses these page_views
 * entirely so a visitor who rejected analytics sends nothing identifiable.
 */
export function sendGaPageView(path?: string): boolean {
  const saved = readSavedConsent();
  if (saved && !saved.analytics) return false;
  const gtag = gtagFn();
  if (!gtag) return false;
  gtag("event", "page_view", {
    send_to: GA_MEASUREMENT_ID,
    page_path: path || window.location.pathname + window.location.search,
    page_location: window.location.href,
    page_title: document.title,
  });
  return true;
}
