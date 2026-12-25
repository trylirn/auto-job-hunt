import { describe, it, expect, beforeEach, vi } from "vitest";
import { existsSync, readFileSync } from "fs";
import { sendGaPageView } from "@/lib/analytics";

describe("GA4 page_view (analytics on by default, no consent banner)", () => {
  beforeEach(() => {
    localStorage.clear();
    (window as unknown as { gtag?: unknown }).gtag = vi.fn();
  });

  it("sends SPA page_view without any stored consent choice", () => {
    expect(sendGaPageView("/jobs/in/canada")).toBe(true);
    expect((window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag).toHaveBeenCalledWith(
      "event", "page_view",
      expect.objectContaining({ send_to: "G-FJTL2TMEF2", page_path: "/jobs/in/canada" }),
    );
  });

  it("ignores a stale rejected choice from the removed banner", () => {
    localStorage.setItem("eplicant-consent-v1", JSON.stringify({ analytics: false, advertising: false }));
    expect(sendGaPageView("/")).toBe(true);
  });

  it("returns false when gtag has not loaded", () => {
    delete (window as unknown as { gtag?: unknown }).gtag;
    expect(sendGaPageView("/")).toBe(false);
  });

  it("defaults analytics granted and advertising denied, with no banner UI", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    const footer = readFileSync("src/components/Footer.tsx", "utf8");
    const html = readFileSync("index.html", "utf8");
    expect(existsSync("src/components/ConsentBanner.tsx")).toBe(false);
    expect(app).not.toContain("ConsentBanner");
    expect(app).toContain("<GaPageview />");
    expect(footer).not.toContain("Privacy choices");
    expect(footer).not.toContain("privacy-choices");
    expect(html).toContain("analytics_storage: 'granted'");
    expect(html).toContain("ad_storage: 'denied'");
    expect(html).toContain("ad_user_data: 'denied'");
    expect(html).toContain("ad_personalization: 'denied'");
    expect(html).not.toContain("eplicant-consent-v1");
    // Exactly one gtag loader / measurement ID in the document.
    expect(html.match(/gtag\/js\?id=/g)).toHaveLength(1);
    expect(html.match(/G-FJTL2TMEF2/g)).toHaveLength(2);
  });

  it("legal pages state analytics on by default, no third-party ads, future ad consent", () => {
    const privacy = readFileSync("src/pages/Privacy.tsx", "utf8");
    const terms = readFileSync("src/pages/Terms.tsx", "utf8");
    for (const page of [privacy, terms]) {
      expect(page).toContain("Analytics cookies are on by default");
      expect(page).toContain("Third-party ads are not currently shown");
      expect(page).not.toContain("subject to your privacy choices");
      expect(page).not.toContain("privacy-choices");
    }
    expect(privacy).toContain("without a consent banner");
    expect(privacy).toContain("certified");
    expect(privacy).toContain("before those cookies are set or personalised ads are served");
    expect(terms).toContain("where consent is required for advertising cookies");
  });
});
