/**
 * Curated internal-link hubs (2026-12-28 internal-linking pass).
 *
 * Google has indexed 1 Eplicant page (brand only) while Bing has 322, so
 * crawl/equity is concentrated on the near-ranking long-tail money hubs
 * from the SEO growth audit instead of spread evenly: the worldwide hub
 * (listings the employer explicitly labelled worldwide — never a
 * work-from-anywhere claim about the whole board), the underserved
 * country hubs, entry-level, /companies, and the top role x worldwide
 * combos. Renderers must still gate every hub/combo link at the usual
 * indexability thresholds (HUB_MIN_JOBS / COMBO_MIN_JOBS /
 * LEVEL_SKILL_MIN_JOBS) so thin noindex pages never collect links.
 * Shared by React and, via scripts/generate-cloudflare-data.mjs, the
 * Cloudflare middleware prerenderer.
 */

/** Country hubs to push first, in priority order. */
export const PRIORITY_HUB_SLUGS = [
  "usa-global",
  "united-states",
  "united-kingdom",
  "canada",
  "germany",
  "india",
  "philippines",
  "nigeria",
] as const;

/**
 * Top role x eligibility combos, with the natural query-matching anchor.
 * "Open worldwide" describes only the listings on that combo page, which
 * the employer explicitly opened worldwide.
 */
export const PRIORITY_COMBOS = [
  { category: "customer-support", hub: "usa-global", anchor: "Remote customer support jobs open worldwide" },
  { category: "data", hub: "usa-global", anchor: "Remote data jobs open worldwide" },
  { category: "software-engineering", hub: "usa-global", anchor: "Remote software engineering jobs open worldwide" },
  { category: "operations", hub: "usa-global", anchor: "Remote operations jobs open worldwide" },
  { category: "customer-support", hub: "nigeria", anchor: "Remote customer support jobs in Nigeria" },
  { category: "data", hub: "nigeria", anchor: "Remote data jobs in Nigeria" },
  { category: "customer-support", hub: "philippines", anchor: "Remote customer support jobs in the Philippines" },
  { category: "software-engineering", hub: "pakistan", anchor: "Remote software engineering jobs in Pakistan" },
] as const;

export const ENTRY_LEVEL_PATH = "/remote-jobs/level/entry-level";
