// Shared location matching for hubs, API filters and eligibility labels.
// Mirror: src/lib/locationMatch.ts — keep the two in sync.
//
// Worldwide means the employer explicitly said so: "Worldwide",
// "Anywhere in the world", or a trailing/leading standalone "Global"/"Anywhere"
// ("Remote, Global", "Anywhere"). "Anywhere in North America" is regional,
// NOT worldwide — the board's promise is honest eligibility labels.
export function isWorldwideLocation(location) {
  const v = String(location ?? "").trim();
  if (!v) return false;
  if (/\bworldwide\b/i.test(v) || /\banywhere in the world\b/i.test(v)) return true;
  return /(?:^|[,;\-–—]\s*)(global|anywhere)\s*$/i.test(v) || /^global\b/i.test(v);
}

// Region eligibility aliases: a role explicitly open to EMEA is open to
// people in Europe/MENA/Africa; APAC includes Asia-Pacific; LATAM is
// Latin America. Country-specific labels never widen to a whole region.
const REGION_MATCHERS = {
  europe: [/\beurope\b/i, /\bemea\b/i, /\beuropean union\b/i],
  "latin america": [/\blatin america\b/i, /\blatam\b/i, /\bamericas\b/i],
  "asia-pacific": [/\basia[- ]pacific\b/i, /\bapac\b/i, /\basia\b/i],
  mena: [/\bmena\b/i, /\bmiddle east\b/i, /\bemea\b/i],
  "sub-saharan africa": [/\bsub[- ]saharan africa\b/i, /\bemea\b/i],
  "east africa": [/\beast africa\b/i, /\bemea\b/i],
  "west africa": [/\bwest africa\b/i, /\bemea\b/i],
  "southern africa": [/\bsouthern africa\b/i, /\bemea\b/i],
};
const REGION_SQL_PATTERNS = {
  europe: ["%europe%", "%emea%", "%european union%"],
  "latin america": ["%latin america%", "%latam%", "%americas%"],
  "asia-pacific": ["%asia-pacific%", "%asia pacific%", "%apac%", "%asia%"],
  mena: ["%mena%", "%middle east%", "%emea%"],
  "sub-saharan africa": ["%sub-saharan africa%", "%emea%"],
  "east africa": ["%east africa%", "%emea%"],
  "west africa": ["%west africa%", "%emea%"],
  "southern africa": ["%southern africa%", "%emea%"],
};

const US_RE = /\bunited states\b|\busa\b|\bu\.s\.a?\.?(?=[\s,;)\]]|$)|\bus\b/i;
const PAKISTAN_RE = /\bpakistan\b|\bkarachi\b|\blahore\b|\bislamabad\b|\brawalpindi\b|\bfaisalabad\b|\bpeshawar\b|\bquetta\b|\bmultan\b/i;
const UK_RE = /\bunited kingdom\b|\buk\b|\bu\.k\.(?=[\s,;)\]]|$)|\bengland\b|\bscotland\b|\bwales\b/i;

/**
 * Does a raw ATS location belong to the hub identified by its locationQuery?
 * Special queries ("Global", "United States", "United Kingdom") match their
 * aliases, so "Remote - US", "Remote US" and "UK&I (Remote)" are not missed.
 */
export function hubLocationMatches(locationQuery, location) {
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

// SQL equivalents (column: location) for the special hub queries, so D1
// counts match hubLocationMatches without scanning rows in JS.
// Mirrors isWorldwideLocation: trailing standalone Global/Anywhere only
// after a separator (or alone), leading Global, or explicit worldwide.
// "U.S. Anywhere" / "Remote Anywhere" must NOT match.
export const WORLDWIDE_SQL =
  "(TRIM(location) LIKE '%worldwide%' OR TRIM(location) LIKE '%anywhere in the world%'" +
  " OR TRIM(location) LIKE 'global' OR TRIM(location) LIKE 'anywhere'" +
  " OR TRIM(location) LIKE '%, global' OR TRIM(location) LIKE '%,global'" +
  " OR TRIM(location) LIKE '%; global' OR TRIM(location) LIKE '%;global'" +
  " OR TRIM(location) LIKE '%- global' OR TRIM(location) LIKE '%-global'" +
  " OR TRIM(location) LIKE '%\u2013 global' OR TRIM(location) LIKE '%\u2014 global'" +
  " OR TRIM(location) LIKE '%, anywhere' OR TRIM(location) LIKE '%,anywhere'" +
  " OR TRIM(location) LIKE '%; anywhere' OR TRIM(location) LIKE '%;anywhere'" +
  " OR TRIM(location) LIKE '%- anywhere' OR TRIM(location) LIKE '%-anywhere'" +
  " OR TRIM(location) LIKE '%\u2013 anywhere' OR TRIM(location) LIKE '%\u2014 anywhere'" +
  // Leading "Global" + word boundary (JS /^global\b/): "Global/EMEA",
  // "Global: Remote" count; "Globally" does not.
  " OR (TRIM(location) LIKE 'global%' AND TRIM(location) NOT LIKE 'globally%'))";
export const US_SQL =
  "(location LIKE '%United States%' OR location LIKE '%USA%' OR location LIKE '%U.S.%'" +
  " OR location LIKE '% US' OR location LIKE '% US %' OR location LIKE '% US:%'" +
  " OR location LIKE '%-US%' OR location LIKE 'US %' OR location = 'US'" +
  " OR location LIKE '%(US)%' OR location LIKE '%US,%')";
export const UK_SQL =
  "(location LIKE '%United Kingdom%' OR location LIKE '% UK' OR location LIKE '% UK %'" +
  " OR location LIKE '%UK&I%' OR location LIKE 'UK %' OR location = 'UK'" +
  " OR location LIKE '%(UK)%' OR location LIKE '%UK,%' OR location LIKE '%England%'" +
  " OR location LIKE '%Scotland%' OR location LIKE '%Wales%')";

export const PAKISTAN_SQL =
  "(location LIKE '%Pakistan%' OR location LIKE '%Karachi%' OR location LIKE '%Lahore%'" +
  " OR location LIKE '%Islamabad%' OR location LIKE '%Rawalpindi%' OR location LIKE '%Faisalabad%'" +
  " OR location LIKE '%Peshawar%' OR location LIKE '%Quetta%' OR location LIKE '%Multan%')";

/** SQL fragment for a special location query, or null for a plain LIKE. */
export function locationQuerySql(locationQuery) {
  const q = String(locationQuery ?? "").trim().toLowerCase();
  if (q === "global" || q === "worldwide") return WORLDWIDE_SQL;
  if (q === "united states") return US_SQL;
  if (q === "pakistan") return PAKISTAN_SQL;
  if (q === "united kingdom") return UK_SQL;
  if (REGION_SQL_PATTERNS[q]) {
    return `(${REGION_SQL_PATTERNS[q].map((pat) => `location LIKE '${pat}'`).join(" OR ")})`;
  }
  return null;
}
