/**
 * Single source of truth for page metadata.
 *
 * Every route builds its head tags through `buildMeta()` so nothing can drift.
 * The Netlify edge function (netlify/edge-functions/seo.ts) imports THIS FILE
 * directly, so the HTML a crawler receives and the tags React writes after it
 * loads are always identical.
 *
 * IMPORTANT: keep this file free of imports. Deno (Netlify edge) and Vite
 * (the app) must both be able to load it as-is.
 */

export const SITE_URL = "https://eplicant.com";
export const SITE_NAME = "Eplicant";
export const SITE_LOGO = `${SITE_URL}/logo.png`;

/** Branded 1200x630 share cards (public/og/, scripts/generate-og-images.py).
 * The date in the filename cache-busts social platforms when cards change.
 * Bumped 2026-12-31: X kept serving its cached logo-only card for the
 * homepage, so new image URLs force a fresh card fetch on future shares.
 * Keep in sync with functions/_shared/seo.js. */
export const OG_IMAGE_VERSION = "2026-12-31";
const ogCard = (slug: string) => `${SITE_URL}/og/og-${OG_IMAGE_VERSION}-${slug}.png`;
export const OG_DEFAULT_IMAGE = ogCard("default");

/** Section share card for a path, so a shared link always shows what the
 * page is about instead of the bare logo (Isaac, 2026-12-29). Per-job /
 * per-company cards would need PNG rendering on Workers, which is not
 * reliable here; job and company pages use their section cards, while
 * blog posts and events keep a real cover image when they have one. */
export function ogImageForPath(path: string): string {
  const p = String(path || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  const exact = {
    "/events": "events", "/pricing": "pricing", "/blog": "blog",
    "/write-for-us": "write-for-us", "/remote-jobs-worldwide": "worldwide",
    "/remote-jobs-with-salary": "salary", "/remote-jobs-for-africans": "africans",
    "/remote-jobs-in-asia": "asia", "/remote-jobs-in-europe": "europe",
    "/remote-jobs-in-north-america": "north-america",
    "/remote-jobs-in-south-america": "south-america",
    "/remote-jobs-in-oceania": "oceania", "/companies": "companies",
    "/submit": "submit", "/sponsored": "submit", "/statistics": "statistics",
    "/guides": "guides", "/tools": "guides", "/answers": "guides",
    "/resume-check": "guides", "/newsletter": "blog",
  };
  if (exact[p]) return ogCard(exact[p]);
  if (p.startsWith("/events/")) return ogCard("events");
  if (p.startsWith("/blog/")) return ogCard("blog");
  if (p.startsWith("/job/")) return ogCard("job");
  if (p.startsWith("/companies/")) return ogCard("companies");
  if (p.startsWith("/guides/")) return ogCard("guides");
  if (p === "/remote-jobs" || p.startsWith("/remote-jobs/") || p.startsWith("/jobs/")) return ogCard("browse");
  return OG_DEFAULT_IMAGE;
}

/** True for our own 1200x630 PNG cards (safe to declare width/height/type). */
export function isOgCardImage(url?: string): boolean {
  return typeof url === "string" && url.startsWith(`${SITE_URL}/og/og-`) && url.endsWith(".png");
}

export interface PageMeta {
  title: string;
  description: string;
  canonical: string;
  /** Absolute image URL for social cards. */
  image?: string;
  /** Omit from search indexes (404s, gone listings). */
  noindex?: boolean;
  type?: "website" | "article";
}

export interface BuildMetaInput {
  title: string;
  description: string;
  /** Root-relative path, e.g. "/opportunities". */
  path: string;
  image?: string;
  noindex?: boolean;
  type?: "website" | "article";
  /** Skip the " — Eplicant" suffix when the title already carries the brand. */
  rawTitle?: boolean;
}

export function absoluteUrl(path: string): string {
  if (!path.startsWith("/")) return `${SITE_URL}/${path}`;
  return `${SITE_URL}${path}`;
}

/** Bing flags titles over 70 characters; Google shows about 60. Stay under both limits where possible. */
export const MAX_TITLE_CHARS = 68;

/** Cut to `max` characters at a word boundary. No ellipsis: a truncated
 * job title ending in "…" reads as broken in search results. */
function cutWords(text: string, max: number): string {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut)
    .replace(/[\s,.;:–—-]+$/, "")
    .replace(/\s+(?:and|or|the|a|an|of|for|to|in|at|with|&)$/i, "");
}

export function clampTitle(title: string): string {
  return cutWords(title, MAX_TITLE_CHARS);
}

/** "Page title — Eplicant", dropping the brand (then shortening) if that would be too long. */
export function brandTitle(title: string): string {
  const full = `${title} — ${SITE_NAME}`;
  return full.length <= MAX_TITLE_CHARS ? full : clampTitle(title);
}

/** Trim to a length search engines actually display, without cutting a word. */
export function clampDescription(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 60 ? lastSpace : max).trimEnd()}…`;
}

export function buildMeta({
  title,
  description,
  path,
  image,
  noindex = false,
  type = "website",
  rawTitle = false,
}: BuildMetaInput): PageMeta {
  return {
    title: rawTitle ? clampTitle(title) : brandTitle(title),
    description: clampDescription(description),
    canonical: absoluteUrl(path),
    // No image (or the bare logo) -> the section share card for this path.
    image: !image || image === SITE_LOGO ? ogImageForPath(path) : image,
    noindex,
    type,
  };
}

/* ---------------------------------------------------------------- JSON-LD */

export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: SITE_LOGO,
  email: "trylirn@gmail.com",
  contactPoint: {
    "@type": "ContactPoint",
    email: "trylirn@gmail.com",
    contactType: "customer support",
    url: `${SITE_URL}/contact`,
  },
  description:
    "Eplicant is a global fully remote job board for job seekers on every continent that labels every role by who can apply — worldwide, a named region, or named countries — with free search, full descriptions, apply links and HR/founder contacts where available for everyone, and AI resume checks (2 free, then a one-time $6 pass).",
};

export const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  description:
    "Eplicant is a global fully remote job board for job seekers on every continent that labels every role by who can apply — worldwide, a named region, or named countries — with free search, full descriptions, apply links and HR/founder contacts where available for everyone, and AI resume checks (2 free, then a one-time $6 pass).",
};

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

export function itemListJsonLd(
  name: string,
  items: { name: string; path: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: absoluteUrl(it.path),
    })),
  };
}

export function dedupeFaqs(entries: { question: string; answer: string }[]) {
  const seen = new Set();
  return (entries ?? []).filter((e) => {
    const key = String(e?.question ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  });
}

export function faqJsonLd(entries: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: dedupeFaqs(entries).map((e) => ({
      "@type": "Question",
      name: e.question,
      acceptedAnswer: { "@type": "Answer", text: e.answer },
    })),
  };
}

/* ------------------------------------------------------- JobPosting JSON-LD */

/** Region names emitted by the location pipeline → countries in that region
 * (full regional lists, so JobPosting schema never narrows an EMEA/Europe
 * role to a handful of representative countries). */
export const REGION_TO_COUNTRIES: Record<string, string[]> = {
  "Sub-Saharan Africa": ["Nigeria", "Kenya", "South Africa", "Ghana", "Ethiopia", "Uganda", "Tanzania", "Rwanda", "Senegal", "Botswana", "Zambia", "Zimbabwe", "Angola", "Mozambique", "Cameroon"],
  "East Africa": ["Kenya", "Tanzania", "Uganda", "Rwanda", "Ethiopia"],
  "West Africa": ["Nigeria", "Ghana", "Senegal", "Côte d'Ivoire", "Cameroon"],
  "Southern Africa": ["South Africa", "Botswana", "Zambia", "Zimbabwe", "Angola", "Mozambique"],
  "North Africa": ["Egypt", "Morocco", "Tunisia", "Algeria"],
  "MENA": ["Egypt", "United Arab Emirates", "Saudi Arabia", "Jordan", "Morocco", "Qatar", "Kuwait", "Lebanon", "Israel", "Tunisia", "Algeria", "Turkey"],
  "Middle East": ["United Arab Emirates", "Saudi Arabia", "Jordan", "Qatar", "Kuwait", "Lebanon", "Israel", "Turkey", "Egypt"],
  "Europe": ["Germany", "France", "United Kingdom", "Netherlands", "Spain", "Ireland", "Portugal", "Italy", "Belgium", "Switzerland", "Austria", "Sweden", "Norway", "Denmark", "Finland", "Poland", "Czech Republic", "Romania", "Bulgaria", "Hungary", "Greece", "Ukraine", "Serbia", "Croatia", "Estonia", "Lithuania", "Latvia", "Slovakia", "Slovenia", "Iceland", "Luxembourg", "Malta", "Cyprus"],
  "Western Europe": ["Germany", "France", "United Kingdom", "Netherlands", "Ireland", "Portugal", "Italy", "Belgium", "Switzerland", "Austria", "Spain", "Luxembourg"],
  "Eastern Europe": ["Poland", "Romania", "Czech Republic", "Hungary", "Bulgaria", "Ukraine", "Serbia", "Croatia", "Estonia", "Lithuania", "Latvia", "Slovakia", "Slovenia", "Greece"],
  "Latin America": ["Brazil", "Mexico", "Argentina", "Colombia", "Chile", "Peru", "Uruguay", "Costa Rica", "Panama", "Guatemala", "Ecuador", "Bolivia", "Paraguay", "Venezuela", "Dominican Republic"],
  "Caribbean": ["Jamaica", "Dominican Republic", "Trinidad and Tobago"],
  "South Asia": ["India", "Pakistan", "Bangladesh", "Sri Lanka", "Nepal"],
  "Southeast Asia": ["Indonesia", "Philippines", "Vietnam", "Thailand", "Malaysia", "Singapore"],
  "East Asia": ["China", "Japan", "South Korea", "Hong Kong", "Taiwan"],
  "Central Asia": ["Kazakhstan", "Uzbekistan"],
  "Oceania": ["Australia", "New Zealand"],
  "North America": ["United States", "Canada", "Mexico", "Costa Rica", "Panama", "Guatemala"],
  "Americas": ["United States", "Canada", "Mexico", "Brazil", "Colombia", "Argentina", "Chile", "Peru", "Uruguay", "Costa Rica", "Panama", "Guatemala", "Ecuador", "Bolivia", "Paraguay", "Venezuela", "Dominican Republic", "Jamaica", "Trinidad and Tobago"],
  "EMEA": ["United Kingdom", "Germany", "France", "United Arab Emirates", "South Africa", "Netherlands", "Spain", "Ireland", "Portugal", "Italy", "Belgium", "Switzerland", "Austria", "Sweden", "Norway", "Denmark", "Finland", "Poland", "Czech Republic", "Romania", "Bulgaria", "Hungary", "Greece", "Ukraine", "Serbia", "Croatia", "Estonia", "Lithuania", "Latvia", "Slovakia", "Slovenia", "Iceland", "Luxembourg", "Malta", "Cyprus", "Egypt", "Saudi Arabia", "Jordan", "Morocco", "Qatar", "Kuwait", "Lebanon", "Israel", "Tunisia", "Algeria", "Turkey", "Nigeria", "Kenya", "Ghana", "Uganda", "Tanzania", "Rwanda", "Ethiopia", "Senegal", "Botswana", "Zambia", "Zimbabwe", "Angola", "Mozambique", "Cameroon"],
  "APAC": ["Australia", "Singapore", "India", "Japan", "Philippines", "Indonesia", "Malaysia", "Thailand", "Vietnam", "South Korea", "China", "Hong Kong", "Taiwan", "New Zealand", "Pakistan", "Bangladesh", "Sri Lanka", "Nepal"],
  "European Union": ["Germany", "France", "Netherlands", "Spain", "Ireland", "Portugal", "Italy", "Belgium", "Austria", "Sweden", "Denmark", "Finland", "Poland", "Czech Republic", "Romania", "Bulgaria", "Hungary", "Greece", "Croatia", "Estonia", "Lithuania", "Latvia", "Slovakia", "Slovenia", "Luxembourg", "Malta", "Cyprus"],
  "Africa": ["Nigeria", "Kenya", "South Africa", "Ghana", "Egypt", "Uganda", "Tanzania", "Rwanda", "Ethiopia", "Senegal", "Botswana", "Zambia", "Zimbabwe", "Angola", "Mozambique", "Cameroon", "Morocco", "Tunisia", "Algeria"],
  "Asia": ["India", "Singapore", "Philippines", "Indonesia", "Japan", "Pakistan", "Bangladesh", "Sri Lanka", "Nepal", "Malaysia", "Thailand", "Vietnam", "South Korea", "China", "Hong Kong", "Taiwan"],
};


/** Explicit worldwide eligibility only — "Anywhere in North America" is regional. */
export function isWorldwideLocation(location: string | null | undefined): boolean {
  const v = String(location ?? "").trim();
  if (!v) return false;
  if (/\bworldwide\b/i.test(v) || /\banywhere in the world\b/i.test(v)) return true;
  return /(?:^|[,;\-\u2013\u2014]\s*)(global|anywhere)\s*$/i.test(v) || /^global\b/i.test(v);
}

const KNOWN_COUNTRIES: string[] = "United States|United Kingdom|Canada|Mexico|Brazil|Argentina|Chile|Colombia|Peru|Uruguay|Costa Rica|Panama|Guatemala|Ecuador|Bolivia|Paraguay|Venezuela|Dominican Republic|Jamaica|Trinidad and Tobago|Ireland|Germany|France|Spain|Portugal|Italy|Netherlands|Belgium|Switzerland|Austria|Sweden|Norway|Denmark|Finland|Poland|Czechia|Czech Republic|Romania|Bulgaria|Hungary|Greece|Ukraine|Serbia|Croatia|Estonia|Lithuania|Latvia|Slovakia|Slovenia|Iceland|Luxembourg|Malta|Cyprus|Turkey|Israel|United Arab Emirates|Saudi Arabia|Qatar|Kuwait|Jordan|Lebanon|Egypt|Morocco|Tunisia|Algeria|Nigeria|Ghana|Kenya|Uganda|Tanzania|Rwanda|Ethiopia|Senegal|South Africa|Botswana|Zambia|Zimbabwe|Angola|Mozambique|Cameroon|India|Pakistan|Bangladesh|Sri Lanka|Nepal|Philippines|Indonesia|Malaysia|Singapore|Thailand|Vietnam|Japan|South Korea|China|Hong Kong|Taiwan|Australia|New Zealand|Kazakhstan|Uzbekistan".split("|");
/** Segment-exact aliases only, so "can" in prose never becomes Canada. */
const COUNTRY_ALIASES: Record<string, string> = {
  us: "United States", usa: "United States", "u.s": "United States",
  "u.s.a": "United States", "united states of america": "United States",
  uk: "United Kingdom", "u.k": "United Kingdom", england: "United Kingdom",
  scotland: "United Kingdom", wales: "United Kingdom",
  "northern ireland": "United Kingdom", can: "Canada", mex: "Mexico",
  uae: "United Arab Emirates", holland: "Netherlands", deutschland: "Germany",
  "republic of ireland": "Ireland", korea: "South Korea",
};
/**
 * Countries a raw ATS location explicitly names, in order, de-duplicated.
 * Whitelist-only: a city/state/region phrase ("New York", "California",
 * "in the US" handled via the alias, "Toro") never becomes a junk Country
 * in JobPosting schema. Multiple named countries all count
 * ("Remote (United States | Canada)" -> both).
 */
export function applicantCountries(location: string | null | undefined): string[] {
  if (!location || isWorldwideLocation(location)) return [];
  const segments = String(location)
    .replace(/[()\[\]]/g, ",")
    .split(/[,;|/:\u2013\u2014]+|\s+-\s+|\s+(?:or|and)\s+/i)
    .map((x) => x.replace(/\b(?:fully\s+)?remote\b/gi, " ")
      .replace(/\b(?:hybrid|work from home|select locations|all locations|only|based|within)\b/gi, " ")
      .replace(/[\s.]+/g, " ").trim())
    .filter(Boolean);
  const found: string[] = [];
  const add = (name) => { if (name && !found.includes(name)) found.push(name); };
  for (const seg of segments) {
    const lower = seg.toLowerCase().replace(/\.$/, "");
    if (COUNTRY_ALIASES[lower]) { add(COUNTRY_ALIASES[lower]); continue; }
    const exact = KNOWN_COUNTRIES.find((c) => c.toLowerCase() === lower);
    if (exact) { add(exact); continue; }
    // Hyphen-joined codes: "US-Remote" (remote already stripped), "DE-Germany".
    const hyphen = seg.split("-").map((x) => x.trim().toLowerCase()).filter(Boolean);
    const hyphenHit = hyphen.map((h) => COUNTRY_ALIASES[h] ||
      KNOWN_COUNTRIES.find((c) => c.toLowerCase() === h)).find(Boolean);
    if (hyphenHit) { add(hyphenHit); continue; }
    // Known country as a whole phrase inside the segment
    // ("remote within Canada", "in the United States"), longest name first
    // so "South Africa" wins over any shorter overlap.
    const phrase = [...KNOWN_COUNTRIES].sort((a, b) => b.length - a.length)
      .find((c) => new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(seg));
    if (phrase) add(phrase);
  }
  return found;
}
/** Canonical country name, or null unless exactly one country is named. */
export function canonicalCountry(location: string | null | undefined): string | null {
  const countries = applicantCountries(location);
  return countries.length === 1 ? countries[0] : null;
}

const REGION_PATTERNS: [RegExp, string][] = [
  [/\bemea\b/i, "EMEA"], [/\bapac\b|\basia[- ]pacific\b/i, "APAC"],
  [/\bamer\b|\bamericas\b/i, "Americas"], [/\blatam\b|\blatin america\b/i, "Latin America"],
  [/\beuropean union\b/i, "European Union"], [/\bnorth america\b/i, "North America"],
  [/\bsub[- ]saharan africa\b/i, "Sub-Saharan Africa"],
  [/\beast africa\b/i, "East Africa"], [/\bwest africa\b/i, "West Africa"],
  [/\bsouthern africa\b/i, "Southern Africa"], [/\bnorth africa\b/i, "North Africa"],
  [/\bmiddle east\b/i, "Middle East"], [/\bmena\b/i, "MENA"],
  [/\bsoutheast asia\b/i, "Southeast Asia"], [/\bsouth asia\b/i, "South Asia"],
  [/\beast asia\b/i, "East Asia"], [/\bcentral asia\b/i, "Central Asia"],
  [/\bwestern europe\b/i, "Western Europe"], [/\beastern europe\b/i, "Eastern Europe"],
  [/\bcaribbean\b/i, "Caribbean"], [/\boceania\b/i, "Oceania"],
  [/\beurope\b/i, "Europe"], [/\bafrica\b/i, "Africa"], [/\basia\b/i, "Asia"],
];
export function regionCountries(location: string | null | undefined): string[] | null {
  if (!location) return null;
  for (const [re, key] of REGION_PATTERNS) {
    if (re.test(String(location))) return REGION_TO_COUNTRIES[key] ?? null;
  }
  return null;
}


/** Explicit residence restriction stated in the description when the ATS
 * location is vague/wrong (Plan Left: location "Remote", body "Remote in
 * Pakistan (you must live in Pakistan)"). Conservative whitelist only. */
/** Region/list/title residence restrictions (2026-12-26 worldwide audit).
 * Mirror of worker/src/worldwide-audit.js explicitRestriction/titleRestriction
 * — keep patterns in sync. Returns place label or "". */
function restrictionLabel(job: { title?: string | null }, text: string): string {
  const title = String(job?.title ?? "");
  const tm = title.match(/\((LATAM|EMEA|APAC|MENA|North America|Latin America|South America|Europe|Africa|Asia|US|USA|UK)\)\s*$/i)
    || title.match(/[-–—]\s*(LATAM|EMEA|APAC|MENA|Asia|Europe|Africa|North America|Latin America)\s*$/i);
  if (tm) return { LATAM: "Latin America", US: "United States", USA: "United States", UK: "United Kingdom" }[tm[1].toUpperCase()] || tm[1];
  const locList = text.match(/\bLocation(?: and hours)?\s*:\s*([^.]{3,120})\./i);
  if (locList && !/worldwide|anywhere|global/i.test(locList[1])
      && /\b(?:EMEA|APAC|AMER|Sri Lanka|Singapore|Middle East|Eastern Europe|Asia|Latin America|Europe|Africa|United States|United Kingdom)\b/i.test(locList[1])) {
    return locList[1].trim()
      .replace(/^This role will be based remotely in\s+/i, "")
      .replace(/^Must physically reside in\s+/i, "")
      .replace(/\s+regions?$/i, "").replace(/^the\s+/i, "");
  }
  const tz = text.match(/welcome candidates anywhere between (UTC[+-][\d:]+(?:\s*\([^)]+\))? and UTC[+-][\d:]+(?:\s*\([^)]+\))?)/i);
  if (tz) return tz[1];
  const ideally = text.match(/ideally based in [^,]+, but we are open to strong candidates elsewhere in (?:the\s+)?([A-Za-z ]+?)\./i);
  if (ideally) return ideally[1].trim();
  const bullet = text.match(/(?:^|[•\-]\s*)Based in (?:the\s+)?(United States|United Kingdom|EMEA|APAC|LATAM|North America|Latin America|Europe|Africa|Asia)(?:\s+timezones?)?\b/);
  if (bullet) return bullet[1] === "LATAM" ? "Latin America" : bullet[1];
  return "";
}
export function descriptionEligibilityLabel(job: { title?: string | null; location?: string | null; clean_description?: string | null; description?: string | null }): string {
  const text = stripHtml(job?.clean_description || job?.description || "").replace(/\s+/g, " ");
  const restricted = restrictionLabel(job, text);
  if (restricted) return restricted;
  if (!text) return "";
  const countries = [...KNOWN_COUNTRIES].sort((a, b) => b.length - a.length);
  for (const country of countries) {
    const c = country.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`\\bremote\\s+(?:in|within)\\s+(?:the\\s+)?${c}\\b`, "i"),
      new RegExp(`\\b(?:must|required to|need to)\\s+(?:live|reside|be based|be located)\\s+in\\s+(?:the\\s+)?${c}\\b`, "i"),
      new RegExp(`\\b(?:candidates?|applicants?)\\s+(?:must\\s+)?(?:live|reside|be based|be located)\\s+in\\s+(?:the\\s+)?${c}\\b`, "i"),
      new RegExp(`\\b(?:open|available)\\s+(?:only\\s+)?to\\s+(?:candidates?|applicants?|people)?\\s*(?:in|based in|living in)\\s+(?:the\\s+)?${c}\\b`, "i"),
      new RegExp(`\\b${c}\\s+only\\b`, "i"),
    ];
    if (patterns.some((re) => re.test(text))) return country;
  }
  return "";
}

export function jobEligibilityLabel(job: { title?: string | null; location?: string | null; clean_description?: string | null; description?: string | null }): string {
  const stated = jobLocationLabel(job?.location);
  const fromDescription = descriptionEligibilityLabel(job);
  // A named-country restriction in the body beats vague/worldwide ATS labels.
  if (fromDescription && (!stated || stated === "Worldwide")) return fromDescription;
  return stated || fromDescription;
}

function applicantLocationRequirements(location: string | null) {
  // Worldwide only when the employer said so. An empty/"Remote" location is
  // eligibility-not-stated, never "Anywhere".
  if (isWorldwideLocation(location)) return { "@type": "Country", name: "Anywhere" };
  const countries = applicantCountries(location);
  if (countries.length) {
    const req = countries.map((name) => ({ "@type": "Country", name }));
    return req.length === 1 ? req[0] : req;
  }
  const region = regionCountries(location);
  if (region) return region.map((name) => ({ "@type": "Country", name }));
  // Omit rather than emit a junk Country name: Google requires
  // applicantLocationRequirements for TELECOMMUTE, so callers only set
  // TELECOMMUTE when this returns a value.
  return null;
}

const ATS_HOSTS = /(^|\.)(greenhouse\.io|ashbyhq\.com|lever\.co|breezy\.hr|workable\.com|smartrecruiters\.com|recruitee\.com|teamtailor\.com|bamboohr\.com|jobvite\.com|icims\.com|myworkdayjobs\.com|successfactors\.com|taleo\.net)$/i;
function normalizeEmploymentType(value: string | null | undefined): string | null {
  if (!value) return null;
  // ATS values arrive decorated ("Freelance-Remote", "Modified Full-Time",
  // "Full-time Employee", "Regular - Full Time"): strip the decoration and
  // match the employment term itself. "Remote" alone says nothing — omit.
  const key = String(value).toLowerCase().replace(/[^a-z]/g, "")
    .replace(/remote/g, "").replace(/^(regular|modified)/, "").replace(/employee$/, "");
  const map: Record<string, string> = {
    fulltime: "FULL_TIME", permanent: "FULL_TIME", regular: "FULL_TIME", ft: "FULL_TIME",
    parttime: "PART_TIME", pt: "PART_TIME", jobshare: "PART_TIME",
    contract: "CONTRACTOR", contractor: "CONTRACTOR", contracting: "CONTRACTOR",
    contracttohire: "CONTRACTOR", independentcontractor: "CONTRACTOR",
    fixedterm: "CONTRACTOR", seasonal: "CONTRACTOR", interim: "CONTRACTOR",
    consultant: "CONTRACTOR", consulting: "CONTRACTOR",
    freelance: "CONTRACTOR", freelancer: "CONTRACTOR", freelancing: "CONTRACTOR",
    temporary: "TEMPORARY", temp: "TEMPORARY", temptoperm: "TEMPORARY",
    internship: "INTERN", intern: "INTERN", coop: "INTERN",
    volunteer: "VOLUNTEER", volunteering: "VOLUNTEER",
    perdiem: "PER_DIEM",
  };
  if (map[key]) return map[key];
  // Decorated compounds ("Full-time contractor", "Part-time contract"):
  // specific engagement kind wins over hours, matching job-filters.
  if (/intern/.test(key)) return "INTERN";
  if (/volunteer/.test(key)) return "VOLUNTEER";
  if (/contract|freelanc|seasonal|fixedterm|consult/.test(key)) return "CONTRACTOR";
  if (/temporary|temp/.test(key)) return "TEMPORARY";
  if (/parttime/.test(key)) return "PART_TIME";
  if (/fulltime|permanent/.test(key)) return "FULL_TIME";
  return null;
}

function safeHostname(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export interface JobPostingInput {
  id: string;
  title: string;
  company: string;
  location?: string | null;
  salary?: string | null;
  posted_at?: string | null;
  is_remote?: boolean | null;
  job_type?: string | null;
  employment_type?: string | null;
  clean_description?: string | null;
  description?: string | null;
  apply_url?: string | null;
  slug?: string | null;
  apply_before_date?: string | null;
  archived_at?: string | null;
  closed_at?: string | null;
  payment_status?: string | null;
  created_at?: string | null;
  company_logo?: string | null;
}

/**
 * Google JobPosting structured data.
 * - `description` must be the FULL description (Google wants HTML), not an excerpt.
 * - No `directApply`: people apply on the employer's site, not on Eplicant.
 * - `TELECOMMUTE` only for roles that don't require office days.
 */
export function jobPostingJsonLd(
  job: JobPostingInput,
  opts: { descriptionHtml?: string; canonicalPath?: string } = {}
) {
  const plainDescription = stripHtml(job.clean_description || job.description || "");

  const jobPath = job.slug || job.id;
  const now = Date.now();
  const postedRaw = job.posted_at || job.created_at;
  const postedMs = postedRaw ? Date.parse(postedRaw) : NaN;
  // Invalid or future-dated postings would fail Google's JobPosting checks.
  const datePosted = Number.isFinite(postedMs) && postedMs <= now
    ? new Date(postedMs).toISOString() : new Date(now).toISOString();

  let validThrough: string | undefined;
  const closedAt = jobClosedAt(job);
  if (closedAt) {
    const ms = Date.parse(closedAt);
    if (Number.isFinite(ms)) validThrough = new Date(ms).toISOString();
  } else if (job.apply_before_date) {
    const raw = String(job.apply_before_date).trim();
    // A date-only deadline runs to the end of that day, not its first second.
    const deadlineMs = /^\d{4}-\d{2}-\d{2}$/.test(raw)
      ? Date.parse(`${raw}T23:59:59.999Z`) : Date.parse(raw);
    // Past/invalid deadlines are omitted, never replaced with a fabricated
    // +30 days (Google drops postings whose validThrough has passed).
    if (Number.isFinite(deadlineMs) && deadlineMs > now && deadlineMs > Date.parse(datePosted)) {
      validThrough = new Date(deadlineMs).toISOString();
    }
  }
  // No stated deadline (and not closed): validThrough is omitted. A
  // datePosted+30d guess would be a fabricated expiry date in structured
  // data — machines would cite a deadline the employer never set.

  const host = safeHostname(job.apply_url);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: opts.descriptionHtml || plainDescription,
    identifier: {
      "@type": "PropertyValue",
      name: SITE_NAME,
      value: job.id,
    },
    hiringOrganization: {
      "@type": "Organization",
      name: job.company,
      ...(job.company_logo ? { logo: job.company_logo } : {}),
      ...(host && !ATS_HOSTS.test(host) ? { sameAs: `https://${host}` } : {}),
    },
    datePosted,
    ...(validThrough ? { validThrough } : {}),
    url: `${SITE_URL}${opts.canonicalPath || `/job/${jobPath}`}`,
  };

  const officeRequired = isOfficeRequired(`${job.location ?? ""} ${plainDescription}`);
  const effectiveLocation = jobEligibilityLabel(job);
  const isRegion = regionCountries(effectiveLocation) !== null;
  const isGlobal = isWorldwideLocation(effectiveLocation);

  if (job.location && !isRegion && !isGlobal && !job.is_remote) {
    jsonLd.jobLocation = {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: job.location },
    };
  }

  const applicantReq = (job.is_remote || isGlobal || isRegion || applicantCountries(effectiveLocation).length > 0) && !officeRequired
    ? applicantLocationRequirements(effectiveLocation || null) : null;
  if (applicantReq) {
    jsonLd.jobLocationType = "TELECOMMUTE";
    jsonLd.applicantLocationRequirements = applicantReq;
    if (!jsonLd.jobLocation && job.location && !isGlobal) {
      const country = regionCountries(effectiveLocation)?.[0] ?? canonicalCountry(effectiveLocation);
      if (country) jsonLd.jobLocation = {
        "@type": "Place",
        address: { "@type": "PostalAddress", addressCountry: country },
      };
    }
  }

  if (!applicantReq && !jsonLd.jobLocation && job.location && !isGlobal) {
    // No clean applicant country: still give Google a place, as locality.
    jsonLd.jobLocation = {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: String(job.location).trim() },
    };
  }

  const employment = normalizeEmploymentType(job.employment_type || job.job_type);
  if (employment) jsonLd.employmentType = employment;

  const shownSalary = displaySalary(job);
  if (shownSalary) {
    const salary = parseSalary(shownSalary);
    if (salary) jsonLd.baseSalary = salary;
  }

  return jsonLd;
}

/* ------------------------------------------------------ Shared text helpers */

/** Decode the handful of HTML entities job feeds actually use. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

/** HTML (possibly entity-escaped) → one line of plain text. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  let v = html;
  // Some feeds double-escape markup ("&lt;p&gt;") — decode it first.
  if (/&lt;\/?[a-z]/i.test(v)) v = decodeEntities(v);
  return decodeEntities(
    v
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

/* ------------------------------------------------------ Remote-only checks */

/**
 * Phrases that mean a role needs office attendance, even if the listing also
 * says "remote" somewhere. Kept in sync with
 * supabase/functions/_shared/remote-check.ts (Supabase can't import from src/).
 */
export const OFFICE_REQUIRED_PATTERNS: RegExp[] = [
  // "2 days a week in our London office", "three days per week on-site"
  /\b(?:\d|one|two|three|four)\+?\s*(?:or more\s+)?days?\s+(?:a|per|each|every)\s+week\b[^.]{0,60}\b(?:offices?|on[- ]?site|in[- ]person)\b/i,
  // "in the office 3 days a week"
  /\b(?:offices?|on[- ]?site|in[- ]person)\b[^.]{0,40}\b(?:\d|one|two|three|four)\+?\s*days?\s+(?:a|per|each|every)\s+week\b/i,
  // "at least 2 days ... office"
  /\bat least\s+(?:\d|one|two|three|four)\s+days?\b[^.]{0,60}\boffice/i,
  // "this is a hybrid role", "the position is on-site" — the ROLE's mode, not a company perk
  /\b(?:this|the)\s+(?:role|position|job)\s+is\s+(?:a\s+)?(?:hybrid|on[- ]?site|in[- ]office|office[- ]based)\b/i,
  /\b(?:is|as)\s+a\s+hybrid\s+(?:role|position|job)\b/i,
  /\bhybrid\s+(?:work|working|model|arrangement)\b/i,
  // "you must work from our Berlin office"
  /\b(?:must|required to|expected to|need to)\s+(?:be\s+able\s+to\s+)?(?:work|commute|be)\s+(?:from|in|into|at)\s+(?:the|our)\s+[^.]{0,30}\boffices?\b/i,
  /\bin[- ]office\s+(?:\d|one|two|three|four)\s+days\b/i,
];

/** A match preceded by "not", "no", "never", "don't"… is the opposite ("you don't need to be in the office"). */
const NEGATION_BEFORE = /\b(?:not|no|never|don't|dont|doesn't|won't|isn't|without)\s+(?:\w+\s+){0,2}$/i;

/** The phrase that marks the role as office-based, or null. Useful for logging why a job was flagged. */
export function officeRequiredMatch(text: string | null | undefined): string | null {
  if (!text) return null;
  for (const re of OFFICE_REQUIRED_PATTERNS) {
    const global = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
    for (const m of text.matchAll(global)) {
      const before = text.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
      if (!NEGATION_BEFORE.test(before)) return m[0];
    }
  }
  return null;
}

export function isOfficeRequired(text: string | null | undefined): boolean {
  return officeRequiredMatch(text) !== null;
}

/* -------------------------------------------------------------- Job pages */

/** Job pages with less plain description text than this are noindexed as
 * too thin: ~1200 chars (~200 words) + the shared apply/eligibility/safety
 * guidance on the template keeps indexable job pages substantive (>500
 * main words) without boilerplate drowning the employer's own text. */
export const MIN_JOB_DESCRIPTION_CHARS = 1200;

/** Blog posts with less plain text than this (~400 words; the article
 * template adds shared guidance) are noindexed + left out of the sitemap. */
export const MIN_POST_CHARS = 2400;

export interface JobSeoInput {
  id: string;
  slug?: string | null;
  title: string;
  company: string;
  location?: string | null;
  salary?: string | null;
  is_remote?: boolean | null;
  clean_description?: string | null;
  description?: string | null;
  archived_at?: string | null;
  closed_at?: string | null;
  apply_before_date?: string | null;
  payment_status?: string | null;
}

/** Closed = archived (non-pending) or deadline passed. Closed pages stay
 * accessible for 20 days with a Closed banner, noindex, no apply link. */
export function jobClosedAt(job: JobSeoInput): string | null {
  if (!job || job.payment_status === "pending") return null;
  if (job.archived_at) return job.closed_at || job.archived_at;
  if (job.apply_before_date && String(job.apply_before_date).slice(0, 10) < new Date().toISOString().slice(0, 10)) {
    return job.apply_before_date;
  }
  return null;
}
export function jobIsClosed(job: JobSeoInput): boolean { return !!jobClosedAt(job); }

export function jobPath(job: { id: string; slug?: string | null }): string {
  return `/job/${job.slug || job.id}`;
}

/** "United Kingdom", "Worldwide", or "" when we only know it's remote. */
export function jobLocationLabel(location: string | null | undefined): string {
  let v = (location || "").replace(/\s+/g, " ").trim();
  if (!v || /^remote$/i.test(v)) return "";
  if (isWorldwideLocation(v)) return "Worldwide";
  // "Remote - United States" / "United States (Remote)" -> "United States":
  // the title already says Remote, repeating it wastes title characters.
  v = v.replace(/^remote\s*[-–—:,|]\s*/i, "")
       .replace(/\s*[-–—:,|]\s*remote$/i, "")
       .replace(/\s*\((?:remote|hybrid)\)\s*$/i, "")
       .replace(/^remote\s+(?=[A-Z])/, "")
       .trim();
  if (!v || /^remote$/i.test(v)) return "";
  if (/^(global|anywhere|worldwide)$/i.test(v)) return "Worldwide";
  return v;
}

/** Keep long multi-country locations short: "United States, Canada, Mexico" → "United States +2". */
function shortLocation(loc: string): string {
  if (loc.length <= 24) return loc;
  const parts = loc.split(/\s*(?:,|;|\||\/|\s-\s)\s*/).filter(Boolean);
  if (parts.length > 1 && parts[0].length <= 24) return `${parts[0]} +${parts.length - 1}`;
  return cutWords(loc, 24);
}

/**
 * <title> for a job page. The full job title is never cut to make room for
 * decorations: the differentiator usually sits at the end of the title
 * ("Enterprise Account Executive - Healthcare Providers (Central)"), and
 * truncating it gave distinct indexable jobs identical titles. Instead the
 * decorations are shed in order — brand, then "Remote", then the location
 * parenthesis — and only if the full title + company still exceeds
 * MAX_TITLE_CHARS is the tag allowed to run long (to MAX_JOB_TITLE_CHARS):
 * a long unique title beats a short duplicate one. Absurdly long ATS
 * titles beyond that are cut at a word boundary as before. Tries, in order:
 *   "Staff Product Designer at Kraken (Remote, United Kingdom) — Eplicant"
 *   "Staff Product Designer at Kraken (Remote, United Kingdom)"
 *   "Staff Product Designer at Kraken (United Kingdom)"
 *   "Staff Product Designer at Kraken"
 * Keep in sync with functions/_shared/seo.js.
 */
export const MAX_JOB_TITLE_CHARS = 100;
export function jobTitleTag(job: JobSeoInput): string {
  const t = job.title.replace(/\s+/g, " ").trim();
  const c = job.company.replace(/\s+/g, " ").trim();
  const loc = shortLocation(jobEligibilityLabel(job));
  const sal = (displaySalary(job) || "").replace(/\s+/g, " ").trim();
  const salBit = sal && sal.length <= 28 ? ` · ${sal}` : "";
  const candidates = [
    ...(salBit ? [`${t} at ${c} (Remote${loc ? `, ${loc}` : ""})${salBit}`, `${t} at ${c} (${loc || "Remote"})${salBit}`] : []),
    `${t} at ${c} (Remote${loc ? `, ${loc}` : ""}) — ${SITE_NAME}`,
    `${t} at ${c} (Remote${loc ? `, ${loc}` : ""})`,
    `${t} at ${c} (${loc || "Remote"})`,
    `${t} at ${c}`,
  ];
  const prefix = jobIsClosed(job) ? "Closed: " : "";
  for (const candidate of candidates) {
    if (prefix.length + candidate.length <= MAX_TITLE_CHARS) return prefix + candidate;
  }
  if (prefix.length + candidates[3].length <= MAX_JOB_TITLE_CHARS) return prefix + candidates[3];
  const tail = ` at ${c} (Remote${loc ? `, ${loc}` : ""})`;
  const room = MAX_TITLE_CHARS - tail.length;
  if (room >= 20) return `${prefix}${cutWords(t, room)}${tail}`;
  return `${prefix}${cutWords(`${t} (Remote${loc ? `, ${loc}` : ""})`, MAX_TITLE_CHARS - prefix.length)}`;
}

/** First line of every job page/meta (2026-12-29 RemJobs gap): eligibility,
 * salary and apply route up front, so an AI answer can choose this page
 * without reading further. Never invents eligibility or pay. */
export function jobLeadLine(job: JobSeoInput): string {
  const loc = jobEligibilityLabel(job);
  const sal = displaySalary(job);
  if (jobIsClosed(job)) return `Closed: this remote ${job.title} role at ${job.company}${loc ? ` (${loc})` : ""} is no longer accepting applications. Browse similar live remote jobs on Eplicant.`;
  return `Remote ${job.title} at ${job.company} — open to ${loc || "eligibility not stated by the employer"}. Salary: ${sal ? sal.replace(/\s+/g, " ").trim() : "not stated"}. Apply direct with the employer.`;
}

/** Meta description for a job page — unique per listing. */
export function jobMetaDescription(job: JobSeoInput): string {
  const plain = stripHtml(job.clean_description || job.description);
  const lead = `${jobLeadLine(job)} Search free; the apply link and contacts are free for everyone.`;
  return clampDescription(plain ? `${lead} ${plain}` : `${lead} Read the full role before you apply.`);
}

/** Should search engines index this job page? */
export function jobIsIndexable(job: JobSeoInput): boolean {
  if (jobIsClosed(job)) return false;
  const plain = stripHtml(job.clean_description || job.description);
  if (plain.length < MIN_JOB_DESCRIPTION_CHARS) return false;
  if (isOfficeRequired(`${job.location ?? ""} ${plain}`)) return false;
  return true;
}

/**
 * Key used to spot the same role imported once per country. Exact match on
 * company + title, the same rule as usePrimaryJob() and the edge function.
 */
export function jobDuplicateKey(job: { company: string; title: string }): string {
  return `${job.company}\u0000${job.title}`;
}

/** Structured salary, else a clear annual range stated in the description.
 * Conservative: currency range with k/comma values, no bonus/equity/OTE. */
export function displaySalary(job: JobSeoInput): string | null {
  if (job.salary?.trim()) return job.salary.trim();
  const text = stripHtml(job.clean_description || job.description);
  const re = /([$£€])\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s*k)\s*(?:-|–|—|to)\s*(?:[$£€]\s*)?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?\s*k)/gi;
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    const before = text.slice(Math.max(0, start - 320), start);
    const after = text.slice(start + m[0].length, start + m[0].length + 80);
    const monthly = /\b(monthly|per month|\/month|a month)\b/i.test(`${before.slice(-100)} ${after}`);
    const explicitSalary = /\b(base salary|salary range|salary|pay range|compensation range|annual pay|base pay|monthly rate|monthly salary|monthly pay|fixed monthly)\b[^.]{0,220}$/i.test(before)
      || /^\s*(usd|eur|gbp)?\s*(per year|annually|annual salary|base salary|per month|monthly)\b/i.test(after);
    const directlyNonBase = /\b(bonus|equity|commission|ote|on[- ]target|signing(?: bonus)?|incentive pay)\b[^.]{0,60}$/i.test(before);
    if (directlyNonBase && !/\b(base salary|salary range|pay range|base pay)\b[^.]{0,80}$/i.test(before)) continue;
    if (!explicitSalary && /\b(bonus|equity|commission|ote|on[- ]target|signing)\b/i.test(`${before.slice(-140)} ${after}`)) continue;
    const vals = [m[2], m[3]].map((v) => /k/i.test(v) ? parseFloat(v) * 1000 : Number(v.replace(/,/g, "")));
    if (vals.some((v) => v < (monthly ? 300 : 20000) || v > (monthly ? 100000 : 2000000)) || vals[1] < vals[0]) continue;
    const fmt = (v: number) => v % 1000 === 0 ? `${v / 1000}k` : v.toLocaleString("en-US");
    return monthly
      ? `${m[1]}${vals[0].toLocaleString("en-US")}–${m[1]}${vals[1].toLocaleString("en-US")} per month`
      : `${m[1]}${fmt(vals[0])}–${m[1]}${fmt(vals[1])}`;
  }
  return null;
}

/**
 * Very conservative salary parser for JobPosting.baseSalary. Only emits a
 * value for clear yearly ranges like "$120,000 – $150,000" or "USD 90k-110k";
 * anything ambiguous returns null (better no salary than a wrong one).
 */
export function parseSalary(raw: string): Record<string, unknown> | null {
  // Only the first segment is base salary: "$128K-$178K \u2022 $24K-$50K Bonus"
  // must not fold the bonus range into baseSalary.
  const text = raw.split(/[\u2022|]/)[0].replace(/,/g, "");
  if (/\b(bonus|equity|commission|ote|on[- ]target)\b/i.test(text)) return null;
  // Explicit code wins over a bare $: "MXN $1,500,000" is pesos, not USD.
  const code = text.match(/\b(MXN|BRL|ARS|CLP|COP|PEN|UYU|EUR|GBP|CAD|AUD|NZD|SGD|HKD|PHP|INR|ZAR|NGN|PLN|CHF|SEK|NOK|DKK|JPY|CNY|KRW|TRY|AED|USD)\b/i)?.[1]?.toUpperCase();
  const currency = code ||
    (/€/i.test(text) ? "EUR" :
    /£/i.test(text) ? "GBP" :
    /(?<![A-Za-z])(?:CA|C)\$/i.test(text) ? "CAD" :
    /(?<![A-Za-z])(?:AU|A)\$/i.test(text) ? "AUD" :
    /(?<![A-Za-z])(?:MX|Mex)\$/i.test(text) ? "MXN" :
    /(?<![A-Za-z])R\$/i.test(text) ? "BRL" :
    /\$|\bUSD\b/i.test(text) ? "USD" : null);
  if (!currency) return null;
  if (/\b(hour|hr|week|day)\b/i.test(text)) return null;
  const monthly = /\b(month|monthly|mo)\b/i.test(text);
  const nums = [...text.matchAll(/(\d+(?:\.\d+)?)\s*(k)?\b/gi)].map((m) =>
    Number(m[1]) * (m[2] ? 1000 : 1)
  ).filter((n) => n >= (monthly ? 300 : 10000) && n <= (monthly ? 100000 : 2000000));
  if (!nums.length) return null;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  return {
    "@type": "MonetaryAmount",
    currency,
    value: {
      "@type": "QuantitativeValue",
      ...(min === max ? { value: min } : { minValue: min, maxValue: max }),
      unitText: monthly ? "MONTH" : "YEAR",
    },
  };
}


/* ------------------------------------------- Exact-question hub titles
 * ChatGPT-search style landing pages: one page per exact question
 * ("348 remote project manager jobs open to people in Canada"), with the
 * live count + current month in the <title>. Counts are real live counts
 * from the same query that lists the jobs — never rounded up or invented.
 * Combo pages (category x country) only index/sitemap at COMBO_MIN_JOBS+
 * so thin combinations never become doorway spam. */

// Raised 8 -> 15 on 2026-12-24 (see HUB_MIN_JOBS): 8-job combo lists were
// crawled-not-indexed doorway-thin; ~68 of 93 combos clear 15.
export const COMBO_MIN_JOBS = 15;

/** Region hubs get country-hub pages but no category combos (overlap). */
export const REGION_HUB_SLUGS = new Set([
  "sub-saharan-africa", "east-africa", "west-africa", "southern-africa",
  "mena", "europe", "latin-america", "asia-pacific",
]);

/** Short role label used in exact-question titles/H1s. */
export const CATEGORY_SHORT_LABELS: Record<string, string> = {
  "software-engineering": "Software Engineering",
  design: "Design",
  "product-management": "Product Manager",
  data: "Data",
  marketing: "Marketing",
  sales: "Sales",
  "customer-support": "Customer Support",
  operations: "Operations",
  finance: "Finance",
  "hr-recruiting": "HR & Recruiting",
};

export function categoryShortLabel(cat: { slug: string; name: string } | undefined | null): string {
  return CATEGORY_SHORT_LABELS[cat?.slug] || cat?.name || "Remote";
}

/** "Dec 2026" (UTC, so server and client agree). */
export function countDateLabel(date = new Date()) {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

/** "Count last updated" label from the listings actually shown (latest
 * updated_at), or null when no check date is known. Never today(): a
 * hub served from cache/snapshot must not claim a fresh count date. */
export function latestCountDateLabel(
  rows: { updated_at?: string | null }[] | string | undefined | null,
): string | null {
  const list = typeof rows === "string" ? [{ updated_at: rows }] : (rows ?? []);
  const day = list
    .map((r) => String(r.updated_at ?? "").slice(0, 10))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Date.parse(`${d}T00:00:00Z`) <= Date.now())
    .sort().at(-1);
  return day ? countDateLabel(new Date(`${day}T00:00:00Z`)) : null;
}

export function monthYearLabel(date = new Date()) {
  return date.toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** "Canada" / "the United States" / "worldwide" for eligibility copy. */
export function hubPlaceName(hub: { slug: string; name: string } | undefined | null): string {
  if (!hub || hub.slug === "usa-global") return "worldwide";
  if (["united-states", "united-kingdom", "netherlands", "philippines"].includes(hub.slug)) {
    return `the ${hub.name}`;
  }
  return hub.name;
}

/** "people in Canada" / "anyone, anywhere" — never "people in worldwide". */
export function hubPeopleIn(hub: { slug: string; name: string } | undefined | null): string {
  return hub?.slug === "usa-global" ? "anyone, anywhere" : `people in ${hubPlaceName(hub)}`;
}

const fmtCount = (n: number) => Number(n || 0).toLocaleString("en-US");

/** Homepage title: live count + month first (AEO count+month rule),
 * keyword "remote jobs" up front for CTR. Falls back without a count. */
export function homeTitle(count: number, date: Date = new Date()) {
  return count > 0
    ? `${fmtCount(count)} Global Remote Jobs by Who Can Apply \u2014 ${monthYearLabel(date)}`
    : `Global Remote Jobs Labelled by Who Can Apply \u2014 ${monthYearLabel(date)}`;
}

/** "{n} Remote Product Manager Jobs — Canada, Dec 2026" */
export function comboTitle(count: number, cat: { slug: string; name: string }, hub: { slug: string; name: string }, date: Date = new Date()): string {
  const label = categoryShortLabel(cat);
  if (hub?.slug === "usa-global") {
    return `${fmtCount(count)} Remote ${label} Jobs Open Worldwide — ${monthYearLabel(date)}`;
  }
  return `${fmtCount(count)} Remote ${label} Jobs — ${hub.name}, ${monthYearLabel(date)}`;
}

/** Exact-question H1: the sentence a person would ask ChatGPT. */
export function comboHeading(count: number, cat: { slug: string; name: string }, hub: { slug: string; name: string }): string {
  const label = categoryShortLabel(cat).toLowerCase();
  if (hub?.slug === "usa-global") {
    return `${fmtCount(count)} remote ${label} jobs open to anyone, anywhere`;
  }
  return `${fmtCount(count)} remote ${label} jobs open to people in ${hubPlaceName(hub)}`;
}

export function comboPath(catSlug: string, hubSlug: string): string {
  return `/remote-jobs/${catSlug}/in/${hubSlug}`;
}

/** True only when a combo clears the index/link gate (COMBO_MIN_JOBS).
 * Unknown counts (still loading / outage) gate closed, matching the
 * middleware, which never links a thin combo. */
export function isIndexableCombo(
  counts: Record<string, number> | undefined | null,
  catSlug: string,
  hubSlug: string,
): boolean {
  return (counts?.[`${catSlug}|${hubSlug}`] ?? 0) >= COMBO_MIN_JOBS;
}

/* ------------------------------------------- Level / skill long-tail hubs
 * /remote-jobs/level/:slug ("remote junior jobs") and
 * /remote-jobs/skill/:slug ("remote Python jobs"), matched on the job
 * title only (src/data/levelSkillHubs.ts). Same thin rule as combos:
 * index + sitemap only at LEVEL_SKILL_MIN_JOBS+ live jobs. */
// Raised 8 -> 15 on 2026-12-24 (see HUB_MIN_JOBS).
export const LEVEL_SKILL_MIN_JOBS = 15;

export function levelPath(slug: string): string {
  return `/remote-jobs/level/${slug}`;
}

export function skillPath(slug: string): string {
  return `/remote-jobs/skill/${slug}`;
}

/** "{n} Remote Junior Jobs — Dec 2026" / "{n} Remote Python Jobs — Dec 2026" */
export function levelSkillTitle(count: number, hub: { name: string }, date: Date = new Date()): string {
  return `${fmtCount(count)} Remote ${hub.name} Jobs — ${monthYearLabel(date)}`;
}

/** Exact-question H1 for level/skill hubs. */
export function levelSkillHeading(count: number, hub: { name: string }): string {
  return `${fmtCount(count)} remote ${hub.name} jobs hiring now`;
}

/** "{n} Remote Product Manager Jobs — Dec 2026" (category hub title). */
export function categoryCountTitle(count: number, cat: { slug: string; name: string }, date: Date = new Date()): string {
  return `${fmtCount(count)} Remote ${categoryShortLabel(cat)} Jobs — ${monthYearLabel(date)}`;
}

/** Count-first exact-question H1 for category hubs. */
export function categoryHeading(count: number, cat: { slug: string; name: string }): string {
  return `${fmtCount(count)} remote ${categoryShortLabel(cat).toLowerCase()} jobs hiring now`;
}

/** Count-first exact-question H1 for country hubs. */
export function hubCountHeading(count: number, hub: { slug: string; name: string }): string {
  return hub?.slug === "usa-global"
    ? `${fmtCount(count)} remote jobs open to anyone, anywhere`
    : `${fmtCount(count)} remote jobs open to people in ${hubPlaceName(hub)}`;
}

/** "{n} Remote Jobs — Canada, Dec 2026" (country hub title). */
export function hubCountTitle(count: number, hub: { slug: string; name: string }, date: Date = new Date()): string {
  if (hub?.slug === "usa-global") {
    return `${fmtCount(count)} Remote Jobs Open Worldwide — ${monthYearLabel(date)}`;
  }
  return `${fmtCount(count)} Remote Jobs — ${hub.name}, ${monthYearLabel(date)}`;
}

/* ------------------------------------------------- Pagination and filters */

/** Country hubs with fewer live jobs than this are noindexed + left out of the sitemap. */
// Raised 5 -> 10 on 2026-12-24: GSC showed 1 indexed vs 5,281 discovered-
// not-indexed + 1,932 crawled-not-indexed, so crawl is concentrated on
// fewer, stronger hubs (companies sitemap 330 -> ~166) instead of thin
// 5-job list pages. Keep the src/lib/seo.ts mirror in sync.
export const HUB_MIN_JOBS = 10;

/** Tracking params that don't change page content (kept indexable). */
const TRACKING_PARAM = /^(utm_\w+|gclid|fbclid|msclkid|ref|source)$/i;

/**
 * Adjust a page's meta for the URL's query string:
 * - `?page=N` (N>1): noindex,follow with own canonical + "Page N" title
 *   (paginated copies must not compete with page 1 in the index).
 * - any filter/search param: noindex, canonical stays on the clean page.
 * Used by <Seo> in the browser AND by the edge function, so both agree.
 */
export function applyQueryToMeta(meta: PageMeta, search: string): PageMeta {
  const params = new URLSearchParams(search);
  const filterKeys = [...params.keys()].filter((k) => k !== "page" && !TRACKING_PARAM.test(k));
  if (filterKeys.length) return { ...meta, noindex: true };

  const page = parseInt(params.get("page") || "1", 10);
  if (!Number.isFinite(page) || page <= 1) return meta;
  // ?page=N only exists on paginated list routes. Anywhere else (job, blog
  // post, guide, static page) it is a duplicate of page 1: noindex it and
  // keep the clean canonical instead of minting an indexable ?page=99 URL.
  // The middleware also 301s these to the clean URL on full loads.
  let canonicalPath = "/";
  try { canonicalPath = new URL(meta.canonical).pathname; } catch { /* keep "/" */ }
  const paginated =
    canonicalPath === "/" ||
    canonicalPath === "/companies" ||
    /^\/(jobs\/in|remote-jobs|companies)\/[^/]+$/.test(canonicalPath) ||
    /^\/remote-jobs\/([^/]+\/in\/[^/]+|(level|skill)\/[^/]+)$/.test(canonicalPath);
  if (!paginated) return { ...meta, noindex: true };

  const suffix = ` — ${SITE_NAME}`;
  const base = meta.title.endsWith(suffix) ? meta.title.slice(0, -suffix.length) : meta.title;
  const withBrand = `${base} (Page ${page})${suffix}`;
  return {
    ...meta,
    title: withBrand.length <= MAX_TITLE_CHARS ? withBrand : `${cutWords(base, MAX_TITLE_CHARS - 10)} (Page ${page})`,
    description: clampDescription(`Page ${page}. ${meta.description}`),
    canonical: `${meta.canonical}?page=${page}`,
    noindex: true,
  };
}

/* ------------------------------------------------------------------ Bots */

/** Crawlers that get fully rendered HTML from the edge function. */
export const BOT_UA_RE =
  /(googlebot|google-inspectiontool|googleother|storebot-google|adsbot-google|mediapartners-google|google-cloudvertexbot|bingbot|bingpreview|msnbot|adidxbot|slurp|duckduckbot|duckassistbot|baiduspider|yandex(bot)?|applebot|petalbot|seznambot|mojeekbot|facebookexternalhit|facebookbot|meta-externalagent|meta-externalfetcher|meta-webindexer|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|redditbot|embedly|ahrefsbot|semrushbot|mj12bot|rogerbot|dotbot|blexbot|dataforseobot|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-searchbot|claude-user|claude-web|anthropic-ai|perplexitybot|perplexity-user|grokbot|xai-searchbot|mistralai-user|google-extended|applebot-extended|cohere-ai|youbot|diffbot|imagesiftbot|omgili|bytespider|amazonbot|ccbot|ia_archiver|archive\.org_bot)/i;

export function isBot(userAgent: string | null | undefined): boolean {
  return !!userAgent && BOT_UA_RE.test(userAgent);
}
