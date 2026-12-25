// Force-unregister any old service workers (security cleanup)
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((registrations) => {
    registrations.forEach((reg) => reg.unregister());
  });
}
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// PostHog is loaded by the official HTML snippet in index.html (pageviews,
// autocapture and session replay on PostHog defaults). Do not also init the
// posthog-js package here: that would double-count pageviews.

createRoot(document.getElementById("root")!).render(<App />);
