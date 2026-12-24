// Ad placement allowlist. No ad code is installed yet; future ad components
// must call isAdEligiblePage() and render nothing when it returns false.
// Indexability alone is NOT enough: thin, gated, transactional, utility and
// duplicate pages are excluded even when reachable.
const NEVER = [
  /^\/login/, /^\/profile/, /^\/account/, /^\/admin/, /^\/submit/,
  /^\/pricing/, /^\/sponsored/, /^\/privacy/, /^\/terms/, /^\/contact/,
  /^\/newsletter/, /^\/resume-check/, /^\/answers/, /^\/alternatives/, /^\/vs\//,
];
export function isAdEligiblePage({
  path = "/", status = 200, indexable = false, isPrimary = true,
  contentChars = 0, liveJobs = null, hasSearchOrFilter = false,
  page = 1, closed = false, gatedOnly = false,
} = {}) {
  const clean = String(path).split(/[?#]/)[0].replace(/\/$/, "") || "/";
  if (status !== 200 || closed || gatedOnly || hasSearchOrFilter || page > 1) return false;
  if (!indexable || !isPrimary) return false;
  if (NEVER.some((re) => re.test(clean))) return false;
  if (clean === "/") return contentChars >= 1200;
  if (/^\/blog\/[^/]+$/.test(clean) || /^\/guides\/[^/]+$/.test(clean)) return contentChars >= 2400;
  if (/^\/job\/[^/]+$/.test(clean)) return contentChars >= 2400;
  if (/^\/companies\/[^/]+$/.test(clean)) return (liveJobs ?? 0) >= 25 && contentChars >= 1200;
  if (/^\/(remote-jobs|jobs\/in)(\/|$)/.test(clean)) return (liveJobs ?? 0) >= 25 && contentChars >= 1200;
  if (clean === "/tools" || clean === "/faq" || clean === "/about") return contentChars >= 2400;
  return false;
}
export const AD_PLACEMENT_RULES = Object.freeze({
  manualOnly: true, autoAds: false, sticky: false, popups: false,
  nearApplyOrUnlock: false, refresh: false,
});
