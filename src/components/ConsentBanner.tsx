import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CONSENT_KEY as KEY, sendGaPageView } from "@/lib/analytics";

type Consent = { analytics: boolean; advertising: boolean; savedAt: string };

function applyConsent(c: Consent) {
  const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.("consent", "update", {
    analytics_storage: c.analytics ? "granted" : "denied",
    ad_storage: c.advertising ? "granted" : "denied",
    ad_user_data: c.advertising ? "granted" : "denied",
    ad_personalization: c.advertising ? "granted" : "denied",
  });
}

/**
 * Consent architecture + Consent Mode updates.
 * IMPORTANT: this is not by itself a Google-certified IAB TCF CMP. Before
 * personalised AdSense ads serve to EEA/UK/Swiss users, enable Google
 * Privacy & Messaging in the AdSense account (or another certified CMP)
 * and verify its TCF signals replace/augment this banner.
 */
export function ConsentBanner() {
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [advertising, setAdvertising] = useState(false);

  useEffect(() => {
    let saved: Consent | null = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { saved = null; }
    if (saved) {
      setAnalytics(!!saved.analytics);
      setAdvertising(!!saved.advertising);
      applyConsent(saved);
    }
    setVisible(!saved || location.hash === "#privacy-choices");
  }, [location.hash]);

  if (!visible) return null;
  const save = (c: Omit<Consent, "savedAt">) => {
    const value = { ...c, savedAt: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(value));
    applyConsent(value);
    // The initial gtag config page_view ran under the denied default, so
    // granting analytics now must send a fresh page_view or this visit
    // never appears in GA4 realtime.
    if (value.analytics) sendGaPageView();
    setVisible(false);
    if (location.hash === "#privacy-choices") history.replaceState(null, "", location.pathname + location.search);
  };
  return (
    <section id="privacy-choices" aria-label="Privacy choices"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-xl border border-border bg-card p-4 shadow-xl sm:p-5">
      <h2 className="text-base font-semibold text-ink">Your privacy choices</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        We use necessary cookies for sign-in and security. Analytics and any future
        advertising cookies are off unless you allow them. Third-party ads are not
        currently shown. Read our <Link className="font-medium text-primary underline" to="/privacy">Privacy Policy</Link>.
      </p>
      <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <label className="flex items-center gap-2"><input type="checkbox" checked={analytics}
          onChange={(e) => setAnalytics(e.target.checked)} /> Analytics</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={advertising}
          onChange={(e) => setAdvertising(e.target.checked)} /> Advertising (future ads)</label>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
          onClick={() => save({ analytics, advertising })}>Save choices</button>
        <button className="rounded-lg border border-border px-4 py-2 text-sm font-semibold"
          onClick={() => save({ analytics: false, advertising: false })}>Reject optional</button>
        <button className="rounded-lg border border-border px-4 py-2 text-sm font-semibold"
          onClick={() => save({ analytics: true, advertising: true })}>Allow all</button>
      </div>
    </section>
  );
}
