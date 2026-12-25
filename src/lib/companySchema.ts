import { absoluteUrl } from "@/lib/seo";
import type { CompanySummary } from "@/hooks/useJobs";

const verifiedUrl = (v?: string | null) =>
  v && /^https?:\/\/[^\s"'<>]+$/i.test(v.trim()) ? v.trim() : null;
const day = (v?: string | null) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/**
 * Organization + WebPage JSON-LD mirroring the SSR company page
 * (functions/_shared/company-evidence.js): enriched only with verified
 * fields, dateModified from the latest live-listing activity, and never
 * aggregateRating/review — Eplicant publishes neither.
 */
export function companyPageJsonLd(co: CompanySummary, slug: string) {
  const path = `/companies/${slug}`;
  const pageUrl = absoluteUrl(path);
  const evidence = co.evidence ?? null;
  const dateModified = [day(evidence?.latest_update), day(evidence?.newest?.posted_at)]
    .filter(Boolean).sort().at(-1) ?? day(co.last_seen_at);
  const website = verifiedUrl(co.website_url);
  const linkedin = verifiedUrl(co.linkedin_url);
  const logo = verifiedUrl(co.company_logo);
  const n = evidence?.live_roles ?? 0;
  const description = evidence
    ? n
      ? `${co.company} has ${n} live fully remote role${n === 1 ? "" : "s"} listed on Eplicant: ${evidence.salary_stated} state a salary and ${evidence.eligibility.worldwide} ${evidence.eligibility.worldwide === 1 ? "is" : "are"} open worldwide. Eligibility is labelled per role from the employer's own listing.`
      : `${co.company} has no live remote roles listed on Eplicant right now. Its company page stays listed and new roles appear here when it hires again.`
    : undefined;
  return [
    {
      "@context": "https://schema.org", "@type": "Organization",
      "@id": `${pageUrl}#organization`, name: co.company,
      url: website || pageUrl,
      ...(logo ? { logo } : {}),
      ...(linkedin ? { sameAs: [linkedin] } : {}),
      ...(co.city || co.country
        ? { address: { "@type": "PostalAddress",
            ...(co.city ? { addressLocality: co.city } : {}),
            ...(co.country ? { addressCountry: co.country } : {}) } }
        : {}),
      ...(description ? { description } : {}),
    },
    {
      "@context": "https://schema.org", "@type": "WebPage",
      "@id": pageUrl, url: pageUrl, name: `Remote jobs at ${co.company}`,
      about: { "@id": `${pageUrl}#organization` },
      ...(dateModified ? { dateModified } : {}),
    },
  ];
}

