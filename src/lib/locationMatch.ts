// Shared location matching for hubs, API filters and eligibility labels.
// Mirror: functions/_shared/location-match.js — keep the two in sync.
//
// Worldwide means the employer explicitly said so: "Worldwide",
// "Anywhere in the world", or a trailing/leading standalone "Global"/"Anywhere"
// ("Remote, Global", "Anywhere"). "Anywhere in North America" is regional,
// NOT worldwide — the board's promise is honest eligibility labels.
export function isWorldwideLocation(location: string | null | undefined): boolean {
  const v = String(location ?? "").trim();
  if (!v) return false;
  if (/\bworldwide\b/i.test(v) || /\banywhere in the world\b/i.test(v)) return true;
  return /(?:^|[,;\-–—]\s*)(global|anywhere)\s*$/i.test(v) || /^global\b/i.test(v);
}

const REGION_MATCHERS: Record<string, RegExp[]> = {
  europe: [/\beurope\b/i, /\bemea\b/i, /\beuropean union\b/i],
  "latin america": [/\blatin america\b/i, /\blatam\b/i, /\bamericas\b/i],
  "asia-pacific": [/\basia[- ]pacific\b/i, /\bapac\b/i, /\basia\b/i],
  mena: [/\bmena\b/i, /\bmiddle east\b/i, /\bemea\b/i],
  "sub-saharan africa": [/\bsub[- ]saharan africa\b/i, /\bemea\b/i],
  "east africa": [/\beast africa\b/i, /\bemea\b/i],
  "west africa": [/\bwest africa\b/i, /\bemea\b/i],
  "southern africa": [/\bsouthern africa\b/i, /\bemea\b/i],
};

const US_RE = /\bunited states\b|\busa\b|\bu\.s\.a?\.?(?=[\s,;)\]]|$)|\bus\b/i;
const PAKISTAN_RE = /\bpakistan\b|\bkarachi\b|\blahore\b|\bislamabad\b|\brawalpindi\b|\bfaisalabad\b|\bpeshawar\b|\bquetta\b|\bmultan\b/i;
const UK_RE = /\bunited kingdom\b|\buk\b|\bu\.k\.(?=[\s,;)\]]|$)|\bengland\b|\bscotland\b|\bwales\b/i;

/**
 * Does a raw ATS location belong to the hub identified by its locationQuery?
 * Special queries ("Global", "United States", "United Kingdom") match their
 * aliases, so "Remote - US", "Remote US" and "UK&I (Remote)" are not missed.
 */
export function hubLocationMatches(
  locationQuery: string | null | undefined,
  location: string | null | undefined,
): boolean {
  const loc = String(location ?? "");
  if (!loc) return false;
  const q = String(locationQuery ?? "").trim().toLowerCase();
  if (q === "global" || q === "worldwide") return isWorldwideLocation(loc);
  if (q === "united states") return US_RE.test(loc);
  if (q === "pakistan") return PAKISTAN_RE.test(loc);
  if (q === "united kingdom") return UK_RE.test(loc) || /uk&i/i.test(loc);
  if (REGION_MATCHERS[q]) return REGION_MATCHERS[q].some((re) => re.test(loc));
  return loc.toLowerCase().includes(q);
}
