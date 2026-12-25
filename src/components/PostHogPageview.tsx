import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { posthog } from "@/lib/posthog";
import { readSavedConsent } from "@/lib/analytics";

export function PostHogPageview() {
  const location = useLocation();

  useEffect(() => {
    // Honour a saved analytics opt-out (EEA/UK/CH banner Reject/withdraw).
    const saved = readSavedConsent();
    if (saved && !saved.analytics) return;
    posthog.capture("$pageview", {
      $current_url: window.location.href,
    });
  }, [location.pathname, location.search]);

  return null;
}