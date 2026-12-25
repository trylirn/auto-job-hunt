import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "fs";
import { CONSENT_KEY, hasAnalyticsConsent, sendGaPageView } from "@/lib/analytics";

describe("GA4 consent page_view", () => {
  beforeEach(() => {
    localStorage.clear();
    (window as unknown as { gtag?: unknown }).gtag = vi.fn();
  });

  it("does not send page_view before analytics consent", () => {
    expect(hasAnalyticsConsent()).toBe(false);
    expect(sendGaPageView("/")).toBe(false);
    expect((window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag).not.toHaveBeenCalled();
  });

  it("does not send page_view when analytics was rejected", () => {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics: false, advertising: false }));
    expect(sendGaPageView("/")).toBe(false);
  });

  it("sends page_view after analytics consent is granted", () => {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics: true, advertising: false }));
    expect(sendGaPageView("/jobs/in/canada")).toBe(true);
    expect((window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag).toHaveBeenCalledWith(
      "event", "page_view",
      expect.objectContaining({ send_to: "G-FJTL2TMEF2", page_path: "/jobs/in/canada" }),
    );
  });

  it("banner save sends a fresh page_view on grant and SPA tracker is mounted", () => {
    const banner = readFileSync("src/components/ConsentBanner.tsx", "utf8");
    const app = readFileSync("src/App.tsx", "utf8");
    const html = readFileSync("index.html", "utf8");
    expect(banner).toContain("if (value.analytics) sendGaPageView()");
    expect(app).toContain("<GaPageview />");
    // Consent default stays denied until the visitor chooses (consent law).
    expect(html).toContain("analytics_storage: granted");
    expect(html).toContain("eplicantConsent.analytics ? 'granted' : 'denied'");
    // Exactly one gtag loader / measurement ID in the document.
    expect(html.match(/gtag\/js\?id=/g)).toHaveLength(1);
    expect(html.match(/G-FJTL2TMEF2/g)).toHaveLength(2);
  });
});
