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

const US_RE = /\bunited states\b|\busa\b|\bu\.s\.a?\.?(?=[\s,;)\]]|$)|\bus\b/i;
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
  if (q === "united kingdom") return UK_RE.test(loc) || /uk&i/i.test(loc);
  return loc.toLowerCase().includes(q);
}

// SQL equivalents (column: location) for the special hub queries, so D1
// counts match hubLocationMatches without scanning rows in JS.
export const WORLDWIDE_SQL =
  "(location LIKE '%worldwide%' OR location LIKE '%anywhere in the world%'" +
  " OR location LIKE '%global' OR location LIKE '%anywhere' OR location LIKE 'global%')";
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

/** SQL fragment for a special location query, or null for a plain LIKE. */
export function locationQuerySql(locationQuery) {
  const q = String(locationQuery ?? "").trim().toLowerCase();
  if (q === "global" || q === "worldwide") return WORLDWIDE_SQL;
  if (q === "united states") return US_SQL;
  if (q === "united kingdom") return UK_SQL;
  return null;
}
