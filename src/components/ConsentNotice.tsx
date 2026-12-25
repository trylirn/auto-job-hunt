import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  CONSENT_KEY,
  COOKIE_NOTICE_ACK_KEY,
  applyAnalyticsConsent,
  readSavedConsent,
  sendGaPageView,
} from "@/lib/analytics";

type Region = { country: string; consentRequired: boolean };

function readAck(): boolean {
  try {
    return !!localStorage.getItem(COOKIE_NOTICE_ACK_KEY);
  } catch {
    return false;
  }
}

/**
 * Region-based consent UI (Real Work From Anywhere method).
 *
 * EEA/UK/Switzerland (and unknown country): analytics is denied by default
 * in index.html; this shows an accept/reject banner until a choice is saved,
 * and again when reopened via the footer's "Privacy choices" link
 * (#privacy-choices) so consent can be changed or withdrawn.
 *
 * Everywhere else (e.g. Nigeria): analytics is granted by default and this
 * shows only a small continuing-use notice with a close button — no
 * accept/reject buttons — until dismissed once.
 *
 * If the region lookup fails, nothing is shown: the Google region defaults
 * in index.html still keep EEA/UK/CH analytics denied.
 */
export function ConsentNotice() {
  const location = useLocation();
  const navigate = useNavigate();
  const [region, setRegion] = useState<Region | null>(null);
  const [saved, setSaved] = useState(readSavedConsent);
  const [acked, setAcked] = useState(readAck);
  const [closed, setClosed] = useState(false);

  const reopened = location.hash === "#privacy-choices";

  useEffect(() => {
    let cancelled = false;
    fetch("/api/consent-region", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || typeof data.consentRequired !== "boolean") return;
        setRegion({ country: String(data.country || "XX"), consentRequired: data.consentRequired });
      })
      .catch(() => {
        /* show nothing; index.html region defaults still protect EEA/UK/CH */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Following the footer "Privacy choices" link reopens the UI even after a
  // choice was saved/dismissed earlier in this session.
  useEffect(() => {
    if (reopened) setClosed(false);
  }, [reopened]);

  if (!region || closed) return null;

  const showBanner = region.consentRequired && (!saved || reopened);
  const showNotice = !region.consentRequired && (!acked || reopened);
  if (!showBanner && !showNotice) return null;

  const finish = () => {
    setClosed(true);
    if (reopened) {
      navigate(location.pathname + location.search, { replace: true });
    }
  };

  const choose = (analytics: boolean) => {
    try {
      localStorage.setItem(
        CONSENT_KEY,
        JSON.stringify({ analytics, savedAt: new Date().toISOString() }),
      );
    } catch {
      /* storage unavailable: still apply the choice for this session */
    }
    setSaved({ analytics });
    applyAnalyticsConsent(analytics);
    // The initial gtag config page_view ran under the denied EEA default, so
    // granting analytics now must send a fresh page_view or this visit never
    // appears in GA4 realtime.
    if (analytics) sendGaPageView();
    finish();
  };

  const dismissNotice = () => {
    try {
      localStorage.setItem(COOKIE_NOTICE_ACK_KEY, new Date().toISOString());
    } catch {
      /* storage unavailable: hide for this session anyway */
    }
    setAcked(true);
    finish();
  };

  if (showBanner) {
    return (
      <section
        aria-label="Privacy choices"
        className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-2xl rounded-xl border border-border bg-card p-4 shadow-xl sm:p-5"
      >
        <p className="text-sm leading-relaxed text-muted-foreground">
          We use necessary cookies for sign-in and security. Analytics cookies are off
          unless you accept them, and help us measure traffic in aggregate. Third-party
          ads are not currently shown. Read our{" "}
          <Link className="font-medium text-primary underline" to="/privacy#privacy-choices">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            className="min-h-11 flex-1 rounded-lg border border-border bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground sm:flex-none sm:px-8"
            onClick={() => choose(true)}
          >
            Accept
          </button>
          <button
            type="button"
            className="min-h-11 flex-1 rounded-lg border border-border bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground sm:flex-none sm:px-8"
            onClick={() => choose(false)}
          >
            Reject
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Cookie notice"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-2xl items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-xl sm:p-5"
    >
      <p className="flex-1 text-sm leading-relaxed text-muted-foreground">
        This site and our partners use cookies for functionality and analytics. By
        continuing to use this site, you consent to this use. Read our{" "}
        <Link className="font-medium text-primary underline" to="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
      <button
        type="button"
        aria-label="Dismiss"
        className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border border-border text-lg leading-none"
        onClick={dismissNotice}
      >
        ×
      </button>
    </section>
  );
}
