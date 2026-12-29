import { useState, useCallback, useMemo } from "react";
import { useParams, Link, useSearchParams, Navigate } from "react-router-dom";
import { Seo } from "@/components/Seo";
import { HUB_MIN_JOBS, REGION_HUB_SLUGS, buildMeta, categoryShortLabel, comboPath, hubCountTitle, hubCountHeading, hubPeopleIn, isIndexableCombo, latestCountDateLabel, monthYearLabel } from "@/lib/seo";
import { REMOTE_CATEGORIES } from "@/data/remoteCategories";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { JobCard } from "@/components/JobCard";
import { JobCardSkeleton } from "@/components/JobCardSkeleton";
import { JobPagination } from "@/components/JobPagination";
import { useComboCounts, useJobs } from "@/hooks/useJobs";
import { COUNTRY_HUBS, getCountryHubBySlug, hubHeading, LEGACY_CITY_REDIRECTS } from "@/data/countryHubs";
import { Briefcase, MapPin } from "lucide-react";
import { COUNTRY_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { getSsrTotalCount } from "@/lib/ssrSeed";
import { MoneyHubLinks } from "@/components/MoneyHubLinks";
import { PRIORITY_HUB_SLUGS } from "@/data/internalLinks";
import { CONTINENTS } from "@/data/continents";

const SITE = "https://eplicant.com";

export default function LocationPage() {
  const params = useParams<{ country?: string }>();
  const slug = params.country ?? "";

  const hub = useMemo(() => {
    const h = getCountryHubBySlug(slug);
    return h
      ? {
          slug: h.slug,
          displayName: h.name,
          blurb: h.blurb,
          keywords: h.keywords,
          locationQuery: h.locationQuery,
          urlPath: `/jobs/in/${h.slug}`,
        }
      : null;
  }, [slug]);

  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
  const setPage = useCallback(
    (p: number) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (p <= 1) next.delete("page");
        else next.set("page", String(p));
        return next;
      });
    },
    [setSearchParams]
  );

  const { data: comboData } = useComboCounts();
  const { data, isLoading } = useJobs({
    location: hub?.locationQuery ?? "",
    page,
    pageSize: 24,
    listingType: "jobs",
  });

  if (!hub) return <Navigate to="/jobs/in" replace />;

  const canonical = `${SITE}${hub.urlPath}`;
  const hubRef = { slug: hub.slug, name: hub.displayName };
  // SSR seed keeps the first React render count-first (no generic/0 flash
  // over the prerendered HTML) until live data replaces it.
  const totalCount = data?.totalCount ?? getSsrTotalCount(hub.urlPath);
  const heading = totalCount !== undefined ? hubCountHeading(totalCount, hubRef) : hubHeading(hubRef);
  const meta = buildMeta({
    title: totalCount !== undefined ? hubCountTitle(totalCount, hubRef) : heading,
    description: totalCount !== undefined
      ? `${totalCount.toLocaleString()} live fully remote jobs explicitly open to ${hubPeopleIn(hubRef)} (${monthYearLabel()}). ${hub.blurb}`
      : hub.blurb,
    path: hub.urlPath,
  });
  const title = meta.title;
  const description = meta.description;

  const jobs = data?.jobs ?? [];
  // Hubs with only a handful of jobs are thin pages: keep them out of the index.
  // Same rule (HUB_MIN_JOBS) is used by the edge function and the sitemap.
  const thinHub = totalCount === undefined || totalCount < HUB_MIN_JOBS;

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: heading,
    itemListElement: jobs.slice(0, 20).map((j, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${SITE}/job/${j.slug ?? j.id}`,
      name: j.title,
    })),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" },
      { "@type": "ListItem", position: 2, name: "Remote jobs by country", item: SITE + "/jobs/in" },
      { "@type": "ListItem", position: 3, name: hub.displayName, item: canonical },
    ],
  };

  // Internal links gate at the middleware thresholds: country hubs at
  // HUB_MIN_JOBS, category combos at COMBO_MIN_JOBS; unknown counts link
  // nothing rather than thin noindex hubs.
  const otherHubs = COUNTRY_HUBS
    .filter((h) => h.slug !== hub.slug && (comboData?.hubs[h.slug] ?? 0) >= HUB_MIN_JOBS)
    .sort((a, b) => {
      const pa = (PRIORITY_HUB_SLUGS as readonly string[]).indexOf(a.slug);
      const pb = (PRIORITY_HUB_SLUGS as readonly string[]).indexOf(b.slug);
      return (pa === -1 ? 99 : pa) - (pb === -1 ? 99 : pb);
    })
    .slice(0, 12);
  const comboCats = REMOTE_CATEGORIES.filter((c) =>
    isIndexableCombo(comboData?.counts, c.slug, hub.slug));

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title={title}
        description={description}
        canonical={canonical}
        image={`${SITE}/logo.png`}
        noindex={thinHub}
        jsonLd={[itemListLd, breadcrumbLd]}
      />

      <Header />

      <section className="border-b bg-card">
        <div className="container py-8 md:py-12">
          <nav className="text-xs text-muted-foreground mb-3" aria-label="Breadcrumb">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <Link to="/jobs/in" className="hover:text-foreground">Remote jobs by country</Link>
            <span className="mx-1.5">/</span>
            <span>{hub.displayName}</span>
          </nav>
          <h1 className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">
            {heading}
          </h1>
          <p className="mt-3 max-w-3xl text-base text-muted-foreground md:text-lg">
            {totalCount !== undefined ? `${totalCount.toLocaleString()} live fully remote jobs explicitly open to ${hubPeopleIn(hubRef)} (${monthYearLabel()}).${latestCountDateLabel(data?.countUpdatedAt ?? jobs) ? ` Count last updated ${latestCountDateLabel(data?.countUpdatedAt ?? jobs)} (latest check across all listings matching this page);` : ""} counts can change during the day as roles open or close. ` : ""}{hub.blurb}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {hub.keywords.map((k) => (
              <span
                key={k}
                className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs text-muted-foreground"
              >
                <MapPin className="h-3 w-3" /> {k}
              </span>
            ))}
          </div>
        </div>
      </section>

      <main className="container py-6 md:py-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold md:text-xl">
            Open remote roles
          </h2>
          {totalCount !== undefined && (
            <p className="text-sm text-muted-foreground">
              {totalCount} job{totalCount !== 1 ? "s" : ""} found
            </p>
          )}
        </div>

        {isLoading ? (
          <div className="job-list">
            {Array.from({ length: 6 }).map((_, i) => (
              <JobCardSkeleton key={i} />
            ))}
          </div>
        ) : jobs.length ? (
          <>
            <div className="job-list">
              {jobs.map((job) => (
                <JobCard key={job.id} job={job} />
              ))}
            </div>
            {data && data.totalPages > 1 && (
              <div className="mt-6 md:mt-8">
                <JobPagination
                  currentPage={page}
                  totalPages={data.totalPages}
                  onPageChange={setPage}
                />
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted">
              <Briefcase className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="mt-4 font-display text-xl font-semibold">
              No remote roles for {hub.displayName} right now
            </h3>
            <p className="mt-1 text-muted-foreground">
              Employers' hiring systems are regularly re-checked — or browse worldwide roles open from anywhere.
            </p>
            <Link to="/" className="mt-3 inline-flex min-h-11 items-center text-sm text-primary hover:underline">
              Browse all remote jobs →
            </Link>
          </div>
        )}
      </main>

      <section className="container py-8 md:py-12">
        <ContentSections
          sections={COUNTRY_GUIDE}
          vars={{ name: hub.displayName, count: (totalCount ?? 0).toLocaleString() }}
        />
      </section>

      {!REGION_HUB_SLUGS.has(hub.slug) && comboCats.length > 0 && (
        <section className="border-t bg-card">
          <div className="container py-8 md:py-12">
            <h2 className="font-display text-lg font-semibold md:text-xl mb-4">
              Remote jobs by type, open to {hubPeopleIn(hubRef)}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {comboCats.map((c) => (
                <li key={c.slug}>
                  <Link to={comboPath(c.slug, hub.slug)}
                    className="inline-flex min-h-11 items-center rounded-full border bg-background px-3.5 text-sm hover:border-primary/40 hover:text-foreground">
                    Remote {categoryShortLabel(c).toLowerCase()} jobs open to {hubPeopleIn(hubRef)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="border-t bg-card">
        <div className="container py-8 md:py-12">
          <h2 className="font-display text-lg font-semibold md:text-xl mb-4">
            Other countries
          </h2>
          <ul className="flex flex-wrap gap-2">
            {otherHubs.map((h) => (
              <li key={h.slug}>
                <Link
                  to={`/jobs/in/${h.slug}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border bg-background px-3.5 text-sm hover:border-primary/40 hover:text-foreground"
                >
                  <MapPin className="h-3 w-3" /> {h.slug === "usa-global" ? "Worldwide-labelled remote jobs" : `Remote jobs in ${h.name}`}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-4">
            <Link to="/jobs/in" className="inline-flex min-h-11 items-center text-sm text-primary hover:underline">
              Browse all countries →
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t bg-card">
        <div className="container py-8 md:py-12">
          <MoneyHubLinks heading={hub.slug === "usa-global" ? "Remote jobs by country, too" : "Also open to you"} excludeHub={hub.slug} maxCombos={3} />
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
            {CONTINENTS.filter((c) => c.hubSlugs.includes(hub.slug)).map((c) => (
              <Link key={c.path} to={c.path} className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
                Remote jobs in {c.name}
              </Link>
            ))}
            <Link to="/remote-jobs-with-salary" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">Remote jobs with salary stated</Link>
            <Link to="/events" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">Remote work events</Link>
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
}

/** Legacy city URLs (`/jobs/in/:city` and `/jobs/in/cities/:city`) → country hub. */
export function LegacyCityRedirect() {
  const params = useParams<{ city?: string; country?: string }>();
  const slug = (params.country ?? params.city ?? "").toLowerCase();
  const target = LEGACY_CITY_REDIRECTS[slug];
  if (target) return <Navigate to={target} replace />;
  if (getCountryHubBySlug(slug)) return <Navigate to={`/jobs/in/${slug}`} replace />;
  return <Navigate to="/jobs/in" replace />;
}
