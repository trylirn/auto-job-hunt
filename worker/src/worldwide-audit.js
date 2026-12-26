// Worldwide-label audit helpers, shared by the ingestion Worker (routine
// check on worldwide-labelled jobs) and scripts/audit-worldwide-jobs.mjs
// (full audit of the live worldwide set).
//
// Rule (Isaac, 2026-12-26): a worldwide label is only downgraded on clear
// evidence. Employer JobPosting applicantLocationRequirements naming one
// country is a flag, not proof — Google requires at least one country and
// has no clear worldwide option, so markup alone never downgrades a job
// whose text clearly says worldwide. An explicit residence restriction in
// the posting text ("must live in X", "open only to candidates in X")
// always beats a worldwide ATS location label.

export function isWorldwideLocation(location) {
  const v = String(location ?? "").trim();
  if (!v) return false;
  if (/\bworldwide\b/i.test(v) || /\banywhere in the world\b/i.test(v)) return true;
  return /(?:^|[,;\-–—]\s*)(global|anywhere)\s*$/i.test(v) || /^global\b/i.test(v);
}

const COUNTRIES = "United States|United Kingdom|Canada|Mexico|Brazil|Argentina|Chile|Colombia|Peru|Uruguay|Costa Rica|Panama|Guatemala|Ecuador|Bolivia|Paraguay|Venezuela|Dominican Republic|Jamaica|Trinidad and Tobago|Ireland|Germany|France|Spain|Portugal|Italy|Netherlands|Belgium|Switzerland|Austria|Sweden|Norway|Denmark|Finland|Poland|Czechia|Czech Republic|Romania|Bulgaria|Hungary|Greece|Ukraine|Serbia|Croatia|Estonia|Lithuania|Latvia|Slovakia|Slovenia|Iceland|Luxembourg|Malta|Cyprus|Turkey|Israel|United Arab Emirates|Saudi Arabia|Qatar|Kuwait|Jordan|Lebanon|Egypt|Morocco|Tunisia|Algeria|Nigeria|Ghana|Kenya|Uganda|Tanzania|Rwanda|Ethiopia|Senegal|South Africa|Botswana|Zambia|Zimbabwe|Angola|Mozambique|Cameroon|India|Pakistan|Bangladesh|Sri Lanka|Nepal|Philippines|Indonesia|Malaysia|Singapore|Thailand|Vietnam|Japan|South Korea|China|Hong Kong|Taiwan|Australia|New Zealand|Kazakhstan|Uzbekistan".split("|");

const REGIONS = [
  "North America", "Latin America", "South America", "European Union",
  "Sub-Saharan Africa", "East Africa", "West Africa", "Southern Africa",
  "North Africa", "Middle East", "Southeast Asia", "South Asia",
  "East Asia", "Central Asia", "Western Europe", "Eastern Europe",
  "EMEA", "APAC", "LATAM", "MENA", "Europe", "Africa", "Asia",
  "Americas", "Oceania", "Caribbean",
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Explicit residence restriction in posting text, or null.
 * Returns { place, evidence } — place is a country or region name.
 * Conservative patterns only; timezone overlap and work-authorization
 * boilerplate do not count.
 */
export function explicitRestriction(text) {
  const t = String(text ?? "").replace(/\s+/g, " ");
  if (!t) return null;
  const places = [...COUNTRIES, ...REGIONS].sort((a, b) => b.length - a.length);
  for (const place of places) {
    const p = esc(place);
    const patterns = [
      new RegExp(`\\b(?:must|required to|need to|needs to)\\s+(?:live|reside|be based|be located)\\s+in\\s+(?:the\\s+)?${p}\\b`, "i"),
      new RegExp(`\\b(?:candidates?|applicants?)\\s+(?:must\\s+)?(?:live|reside|be based|be located)\\s+in\\s+(?:the\\s+)?${p}\\b`, "i"),
      new RegExp(`\\b(?:open|available)\\s+(?:only\\s+)?to\\s+(?:candidates?|applicants?|people\\s+)?(?:based\\s+)?(?:in|living in)\\s+(?:the\\s+)?${p}\\b`, "i"),
      new RegExp(`\\bonly\\s+(?:accepting\\s+)?(?:candidates?|applicants?)\\s+(?:based\\s+)?(?:in|from)\\s+(?:the\\s+)?${p}\\b`, "i"),
      new RegExp(`\\b${p}\\s*[-–—]?\\s*(?:based\\s+)?candidates?\\s+only\\b`, "i"),
      new RegExp(`\\bremote\\s+(?:in|within)\\s+(?:the\\s+)?${p}\\s+only\\b`, "i"),
    ];
    for (const re of patterns) {
      const m = t.match(re);
      if (m) return { place, evidence: m[0] };
    }
  }
  // "Location and hours: Sri Lanka, Singapore, the Middle East, or
  // Eastern Europe." — an explicit eligible-places list.
  const locList = t.match(/\bLocation(?: and hours)?\s*:\s*([^.]{3,120})\./i);
  if (locList && !/worldwide|anywhere|global/i.test(locList[1])) {
    const hit = places.find((place) => new RegExp(`\\b${esc(place)}\\b`, "i").test(locList[1]));
    if (hit) {
      const inner = locList[1].trim()
        .replace(/^This role will be based remotely in\s+/i, "")
        .replace(/^Must physically reside in\s+/i, "")
        .replace(/\s+regions?$/i, "").replace(/^the\s+/i, "");
      return { place: inner, evidence: locList[0] };
    }
  }
  const tz = t.match(/welcome candidates anywhere between (UTC[+-][\d:]+(?:\s*\([^)]+\))? and UTC[+-][\d:]+(?:\s*\([^)]+\))?)/i);
  if (tz) return { place: tz[1], evidence: tz[0] };
  const ideally = t.match(/ideally based in [^.;]+[.;]\s*(?:but\s+)?(?:we (?:are open to|will consider) strong candidates (?:based )?elsewhere in (?:the\s+)?([A-Za-z ]+?)(?:\.|;|\s+##))/i)
    || t.match(/ideally based in [^,]+, but we are open to strong candidates elsewhere in (?:the\s+)?([A-Za-z ]+?)\./i);
  if (ideally) return { place: ideally[1].trim(), evidence: ideally[0] };
  const bulletBased = t.match(/(?:^|[•\-]\s*)Based in (?:the\s+)?(United States|United Kingdom|EMEA|APAC|LATAM|North America|Latin America|Europe|Africa|Asia)(?:\s+timezones?)?\b/);
  if (bulletBased) return { place: bulletBased[1] === "LATAM" ? "Latin America" : bulletBased[1], evidence: bulletBased[0] };
  // "US only" / "UK only" style, segment-exact enough in prose.
  const alias = t.match(/\b(US|USA|U\.S\.|UK|U\.K\.)\s+only\b/);
  if (alias) {
    return {
      place: /UK|U\.K/.test(alias[1]) ? "United Kingdom" : "United States",
      evidence: alias[0],
    };
  }
  return null;
}

/** Region/country restriction carried in the job title, e.g. "(LATAM)". */
export function titleRestriction(title) {
  const m = String(title ?? "").match(/\((LATAM|EMEA|APAC|MENA|North America|Latin America|South America|Europe|Africa|Asia|US|USA|UK)\)\s*$/i)
    || String(title ?? "").match(/[-–—]\s*(LATAM|EMEA|APAC|MENA|Asia|Europe|Africa|North America|Latin America)\s*$/i);
  if (!m) return null;
  const map = { LATAM: "Latin America", US: "United States", USA: "United States", UK: "United Kingdom" };
  return { place: map[m[1].toUpperCase()] || m[1], evidence: m[0] };
}

/** Clear worldwide eligibility wording in posting text. */
export function clearWorldwideText(text) {
  const t = String(text ?? "");
  return /\b(?:work from anywhere|anywhere in the world|from any country|any country in the world|seek[^.]{0,60}around the world|hire[^.]{0,60}around the world|remote[^\n.]{0,30}(?:worldwide|globally)|worldwide[^\n.]{0,30}remote)\b/i.test(t);
}

/** applicantLocationRequirements country names from JobPosting JSON-LD. */
export function applicantLocationRequirements(html) {
  const names = [];
  const blocks = String(html ?? "").matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const b of blocks) {
    let data;
    try { data = JSON.parse(b[1].trim()); } catch { continue; }
    const nodes = [];
    const walk = (n) => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) { n.forEach(walk); return; }
      nodes.push(n);
      if (n["@graph"]) walk(n["@graph"]);
    };
    walk(data);
    for (const node of nodes) {
      const type = node["@type"];
      if (type !== "JobPosting" && !(Array.isArray(type) && type.includes("JobPosting"))) continue;
      const req = node.applicantLocationRequirements;
      const list = Array.isArray(req) ? req : req ? [req] : [];
      for (const r of list) {
        const name = typeof r === "string" ? r : r?.name;
        if (name && !names.includes(String(name))) names.push(String(name));
      }
    }
  }
  return names;
}

/**
 * Classify one worldwide-labelled job.
 * input: { location, description, markupCountries|null }
 *   markupCountries null = employer page unreachable / no JobPosting markup.
 * Returns { verdict, correctedLocation, reason }
 *   verdict: "keep" | "downgrade" | "flag"
 *   flag = markup contradicts but text is not clearly restrictive; keep the
 *          label, surface for human re-read. Never auto-downgrade on flag.
 */
export function classifyWorldwide({ location, description, markupCountries, title }) {
  const restriction = explicitRestriction(description) || titleRestriction(title);
  if (restriction) {
    return {
      verdict: "downgrade",
      correctedLocation: `Remote - ${restriction.place}`,
      reason: `posting text restricts residence: "${restriction.evidence}"`,
    };
  }
  // "Remote"/"Global" markup names are not countries; ignore them.
  const markup = markupCountries == null ? null
    : markupCountries.filter((n) => !/^(remote|global|remote\s*-\s*global|anywhere)$/i.test(String(n).trim()));
  if (markup && markup.length) {
    const worldwideMarkup = markup.some((n) => /anywhere|worldwide|global/i.test(n));
    if (!worldwideMarkup) {
      if (clearWorldwideText(description) || isWorldwideLocation(location)) {
        // Location label itself is the employer's ATS wording; a single
        // markup country is Google's minimum-country rule until the text
        // says otherwise. Flag only when the text gives no worldwide
        // signal at all beyond the label.
        if (clearWorldwideText(description)) {
          return {
            verdict: "keep",
            correctedLocation: location,
            reason: `markup names ${markup.join(", ")} but text clearly says worldwide; markup treated as Google minimum-country`,
          };
        }
        // Description location line names specific cities + Remote and
        // markup names one country: not worldwide on the evidence.
        const cityLine = String(description ?? "").match(/\bLocation\s*:\s*([^\n.]{3,80})/i);
        if (markup.length === 1 && cityLine && /remote/i.test(cityLine[1])
            && !/worldwide|anywhere|global/i.test(cityLine[1])) {
          return {
            verdict: "downgrade",
            correctedLocation: `Remote - ${markup[0]}`,
            reason: `description location "${cityLine[1].trim()}" + markup ${markup[0]}; no worldwide wording`,
          };
        }
        return {
          verdict: "flag",
          correctedLocation: location,
          reason: `markup names ${markup.join(", ")}; no explicit restriction or clear worldwide wording in text`,
        };
      }
    }
    return {
      verdict: "keep",
      correctedLocation: location,
      reason: `markup consistent (${markup.join(", ")})`,
    };
  }
  return {
    verdict: "keep",
    correctedLocation: location,
    reason: markup === null
      ? "employer page unreachable or no JobPosting markup; no text restriction"
      : "no applicantLocationRequirements in markup; no text restriction",
  };
}
