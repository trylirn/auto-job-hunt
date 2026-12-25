import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "fs";
import { PRIVACY_HTML } from "../../functions/_shared/legal-content.js";

describe("PostHog snippet (Eplicant only, defaults, no consent banner)", () => {
  const html = readFileSync("index.html", "utf8");

  it("loads the official snippet once in the head with the project config", () => {
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain("-assets.i.posthog.com");
    expect(head).toContain("/static/array.js");
    expect(head.match(/posthog\.init\(/g)).toHaveLength(1);
    expect(head).toContain(
      "posthog.init('phc_zgGfRLUw6b5xvvdJ94cCJWfrr6MVDp4ZBxDpBAMLK3RH'",
    );
    expect(head).toContain("api_host: 'https://us.i.posthog.com'");
    expect(head).toContain("defaults: '2026-08-30'");
    expect(head).toContain("person_profiles: 'identified_only'");
  });

  it("registers the site super property in the loaded callback", () => {
    expect(html).toMatch(
      /loaded:\s*function\(posthog\)\s*\{\s*posthog\.register\(\{\s*site:\s*'eplicant\.com'\s*\}\);?\s*\}/,
    );
  });

  it("keeps pageviews, autocapture and session replay on PostHog defaults", () => {
    expect(html).not.toContain("capture_pageview");
    expect(html).not.toContain("autocapture:");
    expect(html).not.toContain("disable_session_recording");
    expect(html).not.toContain("opt_out_capturing_by_default");
  });

  it("does not regress consent defaults or add a banner", () => {
    expect(html).toContain("analytics_storage: 'granted'");
    expect(html).toContain("ad_storage: 'denied'");
    expect(html).toContain("ad_user_data: 'denied'");
    expect(html).toContain("ad_personalization: 'denied'");
    expect(existsSync("src/components/ConsentBanner.tsx")).toBe(false);
    expect(readFileSync("src/App.tsx", "utf8")).not.toContain("ConsentBanner");
  });

  it("has no second posthog-js init or manual pageview to double-count", () => {
    expect(existsSync("src/lib/posthog.ts")).toBe(false);
    expect(existsSync("src/components/PostHogPageview.tsx")).toBe(false);
    expect(readFileSync("src/main.tsx", "utf8")).not.toContain("initPostHog");
    expect(readFileSync("src/App.tsx", "utf8")).not.toContain("PostHogPageview");
  });

  it("privacy page truthfully covers PostHog analytics and session replay", () => {
    const privacy = readFileSync("src/pages/Privacy.tsx", "utf8");
    for (const text of [privacy, PRIVACY_HTML]) {
      expect(text).toContain("PostHog");
      expect(text).toContain("session replay");
      expect(text).not.toContain("PostHog where enabled");
      expect(text).not.toContain("where enabled, PostHog");
    }
    expect(privacy).toContain("without a consent");
  });
});
