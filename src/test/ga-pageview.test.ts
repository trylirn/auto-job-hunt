import { describe, it, expect, beforeEach, vi } from "vitest";
import { existsSync, readFileSync } from "fs";
import { sendGaPageView } from "@/lib/analytics";

const EEA_REGION = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR",
  "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK",
  "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

describe("GA4 page_view (region-based consent)", () => {
  beforeEach(() => {
    localStorage.clear();
    (window as unknown as { gtag?: unknown }).gtag = vi.fn();
  });

  it("sends SPA page_view without any stored consent choice (e.g. Nigeria default)", () => {
    expect(sendGaPageView("/jobs/in/canada")).toBe(true);
    expect((window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag).toHaveBeenCalledWith(
      "event", "page_view",
      expect.objectContaining({ send_to: "G-FJTL2TMEF2", page_path: "/jobs/in/canada" }),
    );
  });

  it("ignores a stale rejected choice from the old v1 banner", () => {
    localStorage.setItem("eplicant-consent-v1", JSON.stringify({ analytics: false, advertising: false }));
    expect(sendGaPageView("/")).toBe(true);
  });

  it("does not send SPA page_view after a saved v2 opt-out", () => {
    localStorage.setItem("eplicant-consent-v2", JSON.stringify({ analytics: false, savedAt: "2026-12-25T00:00:00.000Z" }));
    expect(sendGaPageView("/")).toBe(false);
    expect((window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag).not.toHaveBeenCalled();
  });

  it("sends SPA page_view after a saved v2 opt-in", () => {
    localStorage.setItem("eplicant-consent-v2", JSON.stringify({ analytics: true, savedAt: "2026-12-25T00:00:00.000Z" }));
    expect(sendGaPageView("/")).toBe(true);
  });

  it("returns false when gtag has not loaded", () => {
    delete (window as unknown as { gtag?: unknown }).gtag;
    expect(sendGaPageView("/")).toBe(false);
  });

  it("sets EEA-denied then global-granted defaults, then saved v2, before GA loads", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    const footer = readFileSync("src/components/Footer.tsx", "utf8");
    const html = readFileSync("index.html", "utf8");

    expect(existsSync("src/components/ConsentBanner.tsx")).toBe(false);
    expect(existsSync("src/components/ConsentNotice.tsx")).toBe(true);
    expect(app).toContain("<GaPageview />");
    expect(app).toContain("<ConsentNotice />");
    expect(footer).toContain("Privacy choices");
    expect(footer).toContain("/privacy#privacy-choices");

    // Order: region-denied default, global-granted default, saved-choice
    // update, then the gtag loader.
    const regionDefault = html.indexOf("region:");
    const denied = html.indexOf("analytics_storage: 'denied'");
    const granted = html.indexOf("analytics_storage: 'granted'");
    const savedUpdate = html.indexOf("eplicant-consent-v2");
    const loader = html.indexOf("gtag/js");
    expect(denied).toBeGreaterThan(-1);
    expect(denied).toBeLessThan(granted);
    expect(regionDefault).toBeGreaterThan(denied);
    expect(regionDefault).toBeLessThan(granted);
    expect(granted).toBeLessThan(savedUpdate);
    expect(savedUpdate).toBeLessThan(loader);
    expect(html).toContain("wait_for_update: 500");
    expect(html).not.toContain("eplicant-consent-v1");

    // Exactly the EEA + GB + CH codes, in the region array.
    const regionMatch = html.match(/region: \[([^\]]+)\]/);
    expect(regionMatch).not.toBeNull();
    const codes = [...regionMatch![1].matchAll(/'([A-Z]{2})'/g)].map((m) => m[1]);
    expect(codes).toEqual(EEA_REGION);
    expect(codes).not.toContain("NG");

    // Ads always denied in every default/update; functionality/security on.
    expect(html.match(/ad_storage: 'denied'/g)).toHaveLength(3);
    expect(html.match(/ad_user_data: 'denied'/g)).toHaveLength(3);
    expect(html.match(/ad_personalization: 'denied'/g)).toHaveLength(3);
    expect(html).not.toContain("ad_storage: 'granted'");
    expect(html.match(/functionality_storage: 'granted'/g)).toHaveLength(2);
    expect(html.match(/security_storage: 'granted'/g)).toHaveLength(2);

    // Exactly one gtag loader / measurement ID in the document.
    expect(html.match(/gtag\/js\?id=/g)).toHaveLength(1);
    expect(html.match(/G-FJTL2TMEF2/g)).toHaveLength(2);
  });

  it("legal pages state EEA opt-in, elsewhere on-by-default, no ads, certified CMP", () => {
    const privacy = readFileSync("src/pages/Privacy.tsx", "utf8");
    const terms = readFileSync("src/pages/Terms.tsx", "utf8");
    for (const page of [privacy, terms]) {
      expect(page).toContain("Third-party ads are not currently shown");
      expect(page).toContain("off until you opt in");
      expect(page).toContain("on by default");
      expect(page).toContain("Privacy choices");
      expect(page).toContain("continuing to use");
      expect(page).toContain("certified");
      expect(page).not.toContain("without a consent banner");
      expect(page).not.toContain("Analytics cookies are on by default when you visit");
    }
    expect(privacy).toContain('id="privacy-choices"');
    expect(privacy).toContain("before those cookies are set or personalised ads are served");
    expect(terms).toContain("where consent is required for advertising cookies");
    expect(privacy).toContain("Last updated: 25 December 2026");
    expect(terms).toContain("Last updated: 25 December 2026");
  });
});
