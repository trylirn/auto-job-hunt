import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildMeta, isOgCardImage, ogImageForPath, SITE_LOGO } from "@/lib/seo";
// @ts-expect-error plain JS middleware module
import { handleRequest } from "../../functions/_middleware.js";
// @ts-expect-error plain JS mirror module
import { ogImageForPath as ogImageForPathServer, buildMeta as buildMetaServer } from "../../functions/_shared/seo.js";

const CASES: [string, string][] = [
  ["/", "default"], ["/about", "default"], ["/faq", "default"],
  ["/events", "events"], ["/events/some-event", "events"],
  ["/pricing", "pricing"], ["/blog", "blog"], ["/blog/a-post", "blog"],
  ["/write-for-us", "write-for-us"],
  ["/remote-jobs-worldwide", "worldwide"],
  ["/remote-jobs-with-salary", "salary"],
  ["/remote-jobs-for-africans", "africans"],
  ["/remote-jobs-in-europe", "europe"],
  ["/remote-jobs-in-north-america", "north-america"],
  ["/remote-jobs", "browse"], ["/remote-jobs/engineering", "browse"],
  ["/jobs/in", "browse"], ["/jobs/in/germany", "browse"],
  ["/job/some-role-1234abcd", "job"],
  ["/companies", "companies"], ["/companies/acme", "companies"],
  ["/submit", "submit"], ["/statistics", "statistics"],
  ["/guides", "guides"], ["/guides/a-guide", "guides"],
];

describe("OG share cards", () => {
  it("maps every section to its branded card, client and server in sync", () => {
    for (const [path, slug] of CASES) {
      const expected = `https://eplicant.com/og/og-2026-12-29-${slug}.png`;
      expect(ogImageForPath(path), path).toBe(expected);
      expect(ogImageForPathServer(path), path).toBe(expected);
      expect(isOgCardImage(expected)).toBe(true);
    }
  });

  it("buildMeta defaults to the section card, never the bare logo", () => {
    expect(buildMeta({ title: "T", description: "D", path: "/events" }).image)
      .toContain("og-2026-12-29-events.png");
    expect(buildMeta({ title: "T", description: "D", path: "/", image: SITE_LOGO }).image)
      .toContain("og-2026-12-29-default.png");
    expect(buildMetaServer({ title: "T", description: "D", path: "/pricing" }).image)
      .toContain("og-2026-12-29-pricing.png");
    // A real cover image still wins.
    expect(buildMeta({ title: "T", description: "D", path: "/blog/x", image: "https://cdn.example/cover.jpg" }).image)
      .toBe("https://cdn.example/cover.jpg");
  });

  it("every mapped card exists in public/og as a 1200x630 PNG", () => {
    const slugs = [...new Set(CASES.map(([, s]) => s))];
    for (const slug of slugs) {
      const file = `public/og/og-2026-12-29-${slug}.png`;
      expect(existsSync(file), file).toBe(true);
      const buf = readFileSync(file);
      expect(buf.subarray(1, 4).toString()).toBe("PNG");
      expect(buf.readUInt32BE(16), `${file} width`).toBe(1200);
      expect(buf.readUInt32BE(20), `${file} height`).toBe(630);
    }
  });

  it("middleware lets OG card files through instead of 404ing them", async () => {
    // Regression: the KNOWN_FILES allowlist 404ed /og/*.png on first deploy,
    // so every share card pointed at a missing image.
    const next = async () => new Response("asset", { status: 200 });
    const ok = await handleRequest({
      request: new Request("https://eplicant.com/og/og-2026-12-29-default.png"),
      env: {}, next,
    });
    expect(ok.status).toBe(200);
    const missing = await handleRequest({
      request: new Request("https://eplicant.com/ads.txt"),
      env: {}, next,
    });
    expect(missing.status).toBe(404);
  });

  it("index.html fallback head points at the default card with dimensions", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain('property="og:image" content="https://eplicant.com/og/og-2026-12-29-default.png"');
    expect(html).toContain('property="og:image:width" content="1200"');
    expect(html).toContain('property="og:image:height" content="630"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).not.toContain('og:image" content="https://eplicant.com/logo.png"');
  });
});
