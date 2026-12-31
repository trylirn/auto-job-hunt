import { Link, useParams } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { JobBrowser } from "@/components/JobBrowser";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { REMOTE_CATEGORIES, getRemoteCategory } from "@/data/remoteCategories";
import { COUNTRY_HUBS, getCountryHubBySlug } from "@/data/countryHubs";
import { useComboCounts, useJobs } from "@/hooks/useJobs";
import {
  COMBO_MIN_JOBS, REGION_HUB_SLUGS, breadcrumbJsonLd, buildMeta,
  categoryShortLabel, comboHeading, comboPath, comboTitle, faqJsonLd,
  hubPeopleIn, hubPlaceName, isIndexableCombo, monthYearLabel, absoluteUrl, dedupeFaqs } from "@/lib/seo";
import NotFound from "./NotFound";
import { getSsrTotalCount } from "@/lib/ssrSeed";

/**
 * Exact-question landing page: /remote-jobs/:category/in/:country
 * ("348 remote product manager jobs open to people in Canada").
 * Mirrors the middleware prerender: same title/H1/count, noindex below
 * COMBO_MIN_JOBS so thin combinations never become doorway pages.
 */
const TOP_HUB_SLUGS = ["usa-global", "united-states", "united-kingdom", "canada", "germany", "india", "philippines", "nigeria", "kenya", "south-africa", "pakistan"];

export default function RemoteCategoryCountryPage() {
  const { category = "", country = "" } = useParams<{ category: string; country: string }>();
  const cat = getRemoteCategory(category);
  const hub = getCountryHubBySlug(country);
  const { data } = useJobs({
    titleAny: cat?.titleTerms ?? [],
    location: hub?.locationQuery ?? "",
    pageSize: 1,
    countOnly: true,
    listingType: "jobs",
  });
  const { data: comboData } = useComboCounts();
  if (!cat || !hub || REGION_HUB_SLUGS.has(hub.slug)) return <NotFound />;

  const path = comboPath(cat.slug, hub.slug);
  const seeded = data?.totalCount ?? getSsrTotalCount(path);
  const count = seeded ?? 0;
  const label = categoryShortLabel(cat);
  const place = hubPlaceName(hub);
  const peopleIn = hubPeopleIn(hub);
  const heading = seeded !== undefined ? comboHeading(count, cat, hub) : `Remote ${label.toLowerCase()} jobs open to ${peopleIn}`;
  const faqs = [
    {
      question: `How many remote ${label.toLowerCase()} jobs are open to ${peopleIn} right now?`,
      answer: seeded !== undefined
        ? `${count.toLocaleString()} live fully remote ${label.toLowerCase()} jobs on Eplicant are explicitly open to ${peopleIn} (${monthYearLabel()}). The count comes from the same live listings shown on this page and changes as employers post and close roles.`
        : `Live fully remote ${label.toLowerCase()} jobs on Eplicant explicitly open to ${peopleIn} are listed on this page (${monthYearLabel()}). The count changes as employers post and close roles.`,
    },
    {
      question: hub.slug === "usa-global"
        ? `Can I apply for these ${label.toLowerCase()} jobs from anywhere?`
        : `Can I apply for these ${label.toLowerCase()} jobs from ${place}?`,
      answer: hub.slug === "usa-global"
        ? "Yes. Every role on this page is explicitly open worldwide, with no country restriction in the employer's listing. Always confirm the eligibility line in the full job description before applying."
        : `Yes, if you are based in ${place}. Every role here is explicitly labelled open to ${place} in the employer's own listing. Roles open worldwide are listed separately, and you can apply for those from ${place} too.`,
    },
    {
      question: "How do I apply?",
      answer: "Searching and reading full listings is free, and a free account includes 2 AI resume checks. Full descriptions, the direct apply link to the employer's own hiring system, and founder and HR contacts where available (coming soon for more companies, rolling out in batches) are free for everyone. AI resume checks: 2 free, then a one-time $6 pass for unlimited checks for 30 days.",
    },
  ];
  const meta = buildMeta({
    title: seeded !== undefined ? comboTitle(count, cat, hub) : `Remote ${label} Jobs — ${hub.name}`,
    description: `${heading} (${monthYearLabel()}). Every listing is fully remote and explicitly labelled by who can apply. Searching is free; apply links and contacts are free for everyone.`,
    path,
    noindex: seeded === undefined || count < COMBO_MIN_JOBS,
  });
  // Internal combo links only to combos clearing COMBO_MIN_JOBS, matching
  // the middleware prerender/sitemap; unknown counts link nothing.
  const siblingHubs = TOP_HUB_SLUGS
    .map((s) => COUNTRY_HUBS.find((h) => h.slug === s))
    .filter((h) => h && h.slug !== hub.slug
      && isIndexableCombo(comboData?.counts, cat.slug, h.slug));
  const siblingCats = REMOTE_CATEGORIES.filter((c) => c.slug !== cat.slug
    && isIndexableCombo(comboData?.counts, c.slug, hub.slug));

  return (
    <Layout>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Remote jobs by type", path: "/remote-jobs" },
          { name: cat.name, path: `/remote-jobs/${cat.slug}` },
          { name: hub.name, path },
        ]),
        {
          "@context": "https://schema.org", "@type": "CollectionPage",
          name: heading, url: absoluteUrl(path),
        },
        faqJsonLd(faqs),
      ]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span className="mx-1.5">/</span>
          <Link to="/remote-jobs" className="hover:text-primary">Categories</Link>
          <span className="mx-1.5">/</span>
          <Link to={`/remote-jobs/${cat.slug}`} className="hover:text-primary">{cat.name}</Link>
          <span className="mx-1.5">/</span>{hub.name}
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">{heading}</h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">
          {seeded !== undefined
            ? `${count.toLocaleString()} live fully remote ${label.toLowerCase()} jobs explicitly open to ${peopleIn} (${monthYearLabel()}). Counts can change during the day as roles open or close. `
            : `Live fully remote ${label.toLowerCase()} jobs explicitly open to ${peopleIn} (${monthYearLabel()}). Counts can change during the day as roles open or close. `}
          Every listing is labelled from the employer's own words, not guessed.
          Searching is free; each apply link is free for everyone.
        </p>

        <div className="mt-8">
          <JobBrowser
            fixedTitleAny={cat.titleTerms}
            fixedLocation={hub.locationQuery}
            heading={`Latest remote ${label.toLowerCase()} jobs open to ${peopleIn}`}
          />
        </div>

        <div className="mt-12 max-w-[720px]">
          <section>
            <h2 className="text-[1.375rem] text-ink">Common remote {label.toLowerCase()} roles</h2>
            <dl className="mt-4 space-y-4">
              {cat.roles.map((r) => (
                <div key={r.name}>
                  <dt className="font-semibold text-ink">{r.name}</dt>
                  <dd className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{r.summary}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="mt-10">
            <h2 className="text-[1.375rem] text-ink">Frequently asked questions</h2>
            <div className="mt-4 space-y-5">
              {dedupeFaqs(faqs).map((f) => (
                <div key={f.question}>
                  <h3 className="font-semibold text-ink">{f.question}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{f.answer}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-12 border-t border-border pt-8">
          {siblingHubs.length > 0 && (<>
          <h2 className="text-xl text-ink">Remote {label.toLowerCase()} jobs in other countries</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {siblingHubs.map((h) => (
              <li key={h!.slug}>
                <Link to={comboPath(cat.slug, h!.slug)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {label.toLowerCase()} jobs open to {hubPeopleIn(h!)}
                </Link>
              </li>
            ))}
          </ul>
          </>)}
          {siblingCats.length > 0 && (<>
          <h2 className="mt-10 text-xl text-ink">Other remote jobs open to {peopleIn}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {siblingCats.map((c) => (
              <li key={c.slug}>
                <Link to={comboPath(c.slug, hub.slug)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {categoryShortLabel(c).toLowerCase()} jobs open to {peopleIn}
                </Link>
              </li>
            ))}
          </ul>
          </>)}
          <p className="mt-8 text-sm">
            <Link to={`/remote-jobs/${cat.slug}`} className="text-primary hover:underline">All remote {label.toLowerCase()} jobs</Link>
            {" · "}
            <Link to={`/jobs/in/${hub.slug}`} className="text-primary hover:underline">All remote jobs open to {peopleIn}</Link>
          </p>
          <div className="mt-10"><NewsletterSignup id="combo-newsletter" /></div>
        </section>
      </div>
    </Layout>
  );
}
