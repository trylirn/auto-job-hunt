// Company-page evidence: honest, live-listing-derived facts only.
//
// One computation shared by the SSR company page (functions/_middleware.js)
// and the single-company API response (functions/api/[[path]].js), so the
// crawler HTML and the React page quote identical numbers. Everything here
// is counted from the company's own live primary listings — no reviews, no
// ratings, no invented profile facts. Category areas are matched from job
// titles with the same titleTerms the category hubs use (the jobs.category
// column is not a meaningful taxonomy), so a role can match more than one
// area and the counts need not sum to the live-role total.

import { REMOTE_CATEGORIES } from "./seo-data.js";
import { isWorldwideLocation } from "./location-match.js";
import { absoluteUrl, displaySalary, jobEligibilityLabel } from "./seo.js";

/** YYYY-MM-DD for a real, non-future date value, else null: evidence
 *  dates are only shown when a row actually carries a sane one. */
const cleanDate = (v) => {
  const day = String(v ?? "").trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const ms = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(ms) && ms <= Date.now() ? day : null;
};
const maxDate = (a, b) => (!a ? b : !b ? a : a > b ? a : b);

/** ATS placeholder entities, not employers: UUIDs, generic job-post buckets. */
export function isJunkCompanyName(name) {
  const v = String(name ?? "").trim();
  if (!v) return true;
  if (/^[0-9a-f]{8}[- ][0-9a-f]{4}[- ][0-9a-f]{4}[- ][0-9a-f]{4}[- ][0-9a-f]{12}$/i.test(v)) return true;
  if (/^(third[- ]party job posts?|job posts?|jobs?|careers?|company|unknown|confidential|stealth|n\/?a|null|undefined)$/i.test(v)) return true;
  if (/^[0-9a-f]{24,}$/i.test(v.replace(/[- ]/g, ""))) return true;
  return false;
}

/** Only absolute http(s) URLs are verified enough for schema/links. */
export function verifiedUrl(v) {
  const s = String(v ?? "").trim();
  if (!/^https?:\/\/[^\s"'<>]+$/i.test(s)) return null;
  try {
    const u = new URL(s);
    return u.hostname.includes(".") ? s : null;
  } catch {
    return null;
  }
}

/**
 * Rows: the company's live listings (title, location, salary, posted_at,
 * created_at, updated_at, slug/id). Duplicate copies of the same title are
 * collapsed to the oldest copy, matching the primary-copy rule the SSR
 * job list uses, so evidence counts agree with the roles shown.
 */
export function companyEvidenceFromRows(rows) {
  const byTitle = new Map();
  for (const r of rows ?? []) {
    const title = String(r?.title ?? "").trim();
    if (!title) continue;
    const prev = byTitle.get(title);
    if (!prev || String(r.created_at ?? "") < String(prev.created_at ?? "")) {
      byTitle.set(title, r);
    }
  }
  const live = [...byTitle.values()];
  const eligibility = { worldwide: 0, named_place: 0, not_stated: 0 };
  let salaryStated = 0;
  let newest = null;
  let latestUpdate = null;
  const categoryCounts = new Map();
  let uncategorised = 0;
  for (const r of live) {
    if (displaySalary(r)) salaryStated++;
    const label = jobEligibilityLabel(r);
    if (label === "Worldwide") eligibility.worldwide++;
    else if (label) eligibility.named_place++;
    else eligibility.not_stated++;
    const posted = cleanDate(r.posted_at) || cleanDate(r.created_at);
    if (posted && (!newest || posted > newest.posted_at)) {
      newest = {
        title: String(r.title).trim(),
        slug: r.slug || r.id || null,
        posted_at: posted,
      };
    }
    latestUpdate = maxDate(
      latestUpdate,
      cleanDate(r.updated_at) || posted,
    );
    const title = String(r.title).toLowerCase();
    let matched = false;
    for (const cat of REMOTE_CATEGORIES) {
      if (cat.titleTerms.some((t) => title.includes(t.toLowerCase()))) {
        categoryCounts.set(cat.slug, (categoryCounts.get(cat.slug) ?? 0) + 1);
        matched = true;
      }
    }
    if (!matched) uncategorised++;
  }
  const categories = REMOTE_CATEGORIES
    .filter((c) => categoryCounts.has(c.slug))
    .map((c) => ({ slug: c.slug, name: c.name, count: categoryCounts.get(c.slug) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 6);
  return {
    live_roles: live.length,
    salary_stated: salaryStated,
    eligibility,
    newest,
    categories,
    uncategorised,
    latest_update: latestUpdate,
  };
}

/** Freshness date for the page: latest live-listing activity, else the
 *  directory's last-seen date, else null (never "today" by default). */
export function companyDateModified(evidence, lastSeenAt) {
  return maxDate(
    cleanDate(evidence?.latest_update),
    cleanDate(evidence?.newest?.posted_at),
  ) || cleanDate(lastSeenAt);
}

/**
 * Organization + WebPage JSON-LD for a company page, enriched only with
 * verified fields: the company's own website/LinkedIn/city/country when a
 * researched profile supplies them, its logo when one is stored, and a
 * description counted from live listings. Deliberately no aggregateRating
 * or review — Eplicant publishes neither.
 */
export function companyPageJsonLd({
  name, path, logo, websiteUrl, linkedinUrl, city, country,
  evidence, lastSeenAt,
}) {
  const pageUrl = absoluteUrl(path);
  const website = verifiedUrl(websiteUrl);
  const linkedin = verifiedUrl(linkedinUrl);
  const logoUrl = verifiedUrl(logo);
  const dateModified = companyDateModified(evidence, lastSeenAt);
  const n = evidence?.live_roles ?? 0;
  const description = evidence
    ? n
      ? `${name} has ${n} live fully remote role${n === 1 ? "" : "s"} listed on Eplicant: ${evidence.salary_stated} state a salary and ${evidence.eligibility.worldwide} ${evidence.eligibility.worldwide === 1 ? "is" : "are"} open worldwide. Eligibility is labelled per role from the employer's own listing.`
      : `${name} has no live remote roles listed on Eplicant right now. Its company page stays listed and new roles appear here when it hires again.`
    : undefined;
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${pageUrl}#organization`,
    name,
    url: website || pageUrl,
    ...(logoUrl ? { logo: logoUrl } : {}),
    ...(linkedin ? { sameAs: [linkedin] } : {}),
    ...(city || country
      ? {
          address: {
            "@type": "PostalAddress",
            ...(city ? { addressLocality: city } : {}),
            ...(country ? { addressCountry: country } : {}),
          },
        }
      : {}),
    ...(description ? { description } : {}),
  };
  const webPage = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": pageUrl,
    url: pageUrl,
    name: `Remote jobs at ${name}`,
    about: { "@id": `${pageUrl}#organization` },
    ...(dateModified ? { dateModified } : {}),
  };
  return [organization, webPage];
}

