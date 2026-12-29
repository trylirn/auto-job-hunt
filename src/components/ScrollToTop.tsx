import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

/**
 * Every new page opens at the top (Isaac, 2026-12-29: pages were opening
 * scrolled to the bottom because the SPA kept the previous page's scroll
 * position). Hash links still land on their anchor; search-param-only
 * changes (filters/pagination) keep the current position.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const first = useRef(true);

  useLayoutEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    if (hash) {
      const id = decodeURIComponent(hash.slice(1));
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
        return;
      }
      // Anchor may render after data loads; retry once on the next frame.
      const raf = window.requestAnimationFrame(() => {
        document
          .getElementById(id)
          ?.scrollIntoView({ behavior: "instant" as ScrollBehavior, block: "start" });
      });
      return () => window.cancelAnimationFrame(raf);
    }
    // Initial load: the browser/SSR already starts at the top.
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname, hash]);

  return null;
}
