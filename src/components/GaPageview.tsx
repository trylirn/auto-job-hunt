import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { sendGaPageView } from "@/lib/analytics";

/** GA4 page_view for SPA route changes (initial load is sent by gtag config). */
export function GaPageview() {
  const location = useLocation();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Let the route update document.title before reporting the view.
    const t = window.setTimeout(() => {
      sendGaPageView(location.pathname + location.search);
    }, 0);
    return () => window.clearTimeout(t);
  }, [location.pathname, location.search]);

  return null;
}
