import { useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { JobBrowser } from "@/components/JobBrowser";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { REMOTE_CATEGORIES, getRemoteCategory } from "@/data/remoteCategories";
import { LEVEL_HUBS, SKILL_HUBS } from "@/data/levelSkillHubs";
import { LEVEL_SKILL_MIN_JOBS, hubPeopleIn, isIndexableCombo, levelPath, skillPath } from "@/lib/seo";
import { useSalaryData } from "@/hooks/useSalaryData";
import { useCategoryCounts, useComboCounts, useJobs } from "@/hooks/useJobs";
import { computeBenchmarks, formatUsd, LEVELS } from "@/lib/salaryBenchmarks";
import { breadcrumbJsonLd, buildMeta, dedupeFaqs, faqJsonLd, absoluteUrl, HUB_MIN_JOBS, categoryCountTitle, categoryHeading, categoryShortLabel, comboPath, latestCountDateLabel, monthYearLabel } from "@/lib/seo";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import { getStaticRoute } from "@/lib/routes";
import NotFound from "./NotFound";
import { CATEGORY_GUIDE, CATEGORIES_INDEX_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { getSsrTotalCount } from "@/lib/ssrSeed";

const RemoteCategoryPage = () => {
  const { category = "" } = useParams<{ category: string }>();
  const cat = getRemoteCategory(category);
  const { data: listData } = useJobs({ titleAny: cat?.titleTerms ?? [], pageSize: 20, listingType: "jobs" });
  const { data: salary } = useSalaryData();
  const { data: comboData } = useComboCounts();
  const { data: levelSkillData } = useCategoryCounts([
    ...LEVEL_HUBS.map((h) => ({ slug: `level:${h.slug}`, titleTerms: h.titleTerms })),
    ...SKILL_HUBS.map((h) => ({ slug: `skill:${h.slug}`, titleTerms: h.titleTerms })),
  ]);
  const bench = useMemo(
    () => (salary ? computeBenchmarks(salary.rows).benchmarks.filter((b) => b.family === cat?.family) : []),
    [salary, cat?.family]
  );
  if (!cat) return <NotFound />;

  const path = `/remote-jobs/${cat.slug}`;
  const totalCount = listData?.totalCount ?? getSsrTotalCount(path);
  // Same thin-hub rule as the middleware/sitemap: < HUB_MIN_JOBS live jobs is
  // noindex. Unknown count (still loading) stays noindex so React never
  // flips a thin hub to index,follow after load.
  const meta = buildMeta({
    title: totalCount !== undefined ? categoryCountTitle(totalCount, cat) : cat.metaTitle,
    description: totalCount !== undefined
      ? `${totalCount.toLocaleString()} live remote ${categoryShortLabel(cat).toLowerCase()} jobs (${monthYearLabel()}), each labelled by who can apply. ${cat.metaDescription}`
      : cat.metaDescription,
    path,
    noindex: totalCount === undefined || totalCount < HUB_MIN_JOBS,
  });
  const rows = LEVELS.map((l) => bench.find((b) => b.level === l)).filter(Boolean) as typeof bench;
  const salarySample = rows.reduce((n, b) => n + b.count, 0);
  const jobs = listData?.jobs ?? [];
  // Internal links gate at the middleware thresholds (combos
  // COMBO_MIN_JOBS via isIndexableCombo, categories HUB_MIN_JOBS,
  // level/skill LEVEL_SKILL_MIN_JOBS); unknown counts link nothing.
  const comboHubs = ["usa-global", "united-states", "united-kingdom", "canada", "germany", "india", "philippines", "nigeria", "kenya", "south-africa", "pakistan"]
    .map((slug) => COUNTRY_HUBS.find((h) => h.slug === slug))
    .filter((h) => h && isIndexableCombo(comboData?.counts, cat.slug, h.slug));
  const lsCounts = levelSkillData?.counts;
  const levelLinks = LEVEL_HUBS.filter((h) => (lsCounts?.[`level:${h.slug}`]?.jobs ?? 0) >= LEVEL_SKILL_MIN_JOBS);
  const skillLinks = SKILL_HUBS.filter((h) => (lsCounts?.[`skill:${h.slug}`]?.jobs ?? 0) >= LEVEL_SKILL_MIN_JOBS).slice(0, 20);
  const otherCats = REMOTE_CATEGORIES.filter((c) => c.slug !== cat.slug
    && (comboData?.categories[c.slug] ?? 0) >= HUB_MIN_JOBS);

  return (
    <Layout>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Categories", path: "/remote-jobs" },
          { name: cat.name, path },
        ]),
        {
          "@context": "https://schema.org", "@type": "ItemList",
          itemListElement: jobs.map((j, i) => ({
            "@type": "ListItem", position: i + 1,
            url: absoluteUrl(`/job/${j.slug ?? j.id}`), name: j.title,
          })),
        },
        faqJsonLd(cat.faqs),
      ]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span className="mx-1.5">/</span>
          <Link to="/remote-jobs" className="hover:text-primary">Categories</Link>
          <span className="mx-1.5">/</span>{cat.name}
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">{totalCount !== undefined ? categoryHeading(totalCount, cat) : cat.metaTitle}</h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">
          {totalCount !== undefined ? `${totalCount.toLocaleString()} live fully remote ${categoryShortLabel(cat).toLowerCase()} jobs (${monthYearLabel()}), each labelled by who can apply.${latestCountDateLabel(listData?.countUpdatedAt ?? jobs) ? ` Count last updated ${latestCountDateLabel(listData?.countUpdatedAt ?? jobs)} (latest check across all listings matching this page);` : ""} counts can change during the day as roles open or close. ` : ""}Remote {cat.name.toLowerCase()} jobs — worldwide roles labelled in green,
          region and country restrictions labelled on every listing.
        </p>

        <div className="mt-8">
          <JobBrowser fixedTitleAny={cat.titleTerms} heading={`Latest remote ${cat.name.toLowerCase()} jobs`} />
        </div>

        <div className="mt-12 max-w-[720px]">
          <p className="text-[15px] leading-relaxed text-muted-foreground">{cat.intro}</p>

          <section className="mt-10">
            <h2 className="text-[1.375rem] text-ink">Common remote roles</h2>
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
            <h2 className="text-[1.375rem] text-ink">Skills employers ask for</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
              {cat.skills.map((s) => <li key={s}>{s}</li>)}
            </ul>
          </section>

          {salarySample >= 3 && (
            <section className="mt-10">
              <h2 className="text-[1.375rem] text-ink">What these roles pay</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                Annual USD, based on {salarySample} live listings that state a salary range.
              </p>
              <div className="table-scroll mt-4 rounded-[10px] border border-border bg-card" tabIndex={0} role="region" aria-label="Salary benchmarks table">
                <table className="w-full min-w-[28rem] text-sm tabular-nums">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">Level</th><th className="px-4 py-2.5 font-medium">Low</th>
                      <th className="px-4 py-2.5 font-medium">Median</th><th className="px-4 py-2.5 font-medium">High</th>
                      <th className="px-4 py-2.5 font-medium">Listings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((b) => (
                      <tr key={b.level} className="border-b border-border last:border-0">
                        <td className="px-4 py-2.5 font-medium text-ink">{b.level}</td>
                        <td className="px-4 py-2.5">{formatUsd(b.low)}</td>
                        <td className="px-4 py-2.5">{formatUsd(b.median)}</td>
                        <td className="px-4 py-2.5">{formatUsd(b.high)}</td>
                        <td className="px-4 py-2.5">{b.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-[1.375rem] text-ink">Tips for applying</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
              {cat.tips.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>

          <ContentSections
            sections={CATEGORY_GUIDE}
            vars={{ name: cat.name.toLowerCase(), count: (totalCount ?? 0).toLocaleString() }}
            className="mt-10"
          />

          <section className="mt-10">
            <h2 className="text-[1.375rem] text-ink">Frequently asked questions</h2>
            <div className="mt-4 space-y-5">
              {dedupeFaqs(cat.faqs).map((f) => (
                <div key={f.question}>
                  <h3 className="font-semibold text-ink">{f.question}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{f.answer}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-12 border-t border-border pt-8">
          {comboHubs.length > 0 && (<>
          <h2 className="text-xl text-ink">Remote {categoryShortLabel(cat).toLowerCase()} jobs by country</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {comboHubs.map((h) => (
                <li key={h!.slug}>
                  <Link to={comboPath(cat.slug, h!.slug)}
                    className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                    Remote {categoryShortLabel(cat).toLowerCase()} jobs open to {hubPeopleIn(h!)}
                  </Link>
                </li>
              ))}
          </ul>
          </>)}
          <h2 className="mt-10 text-xl text-ink">Remote jobs by level and skill</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {levelLinks.map((h) => (
              <li key={h.slug}>
                <Link to={levelPath(h.slug)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {h.name} jobs
                </Link>
              </li>
            ))}
            {skillLinks.map((h) => (
              <li key={h.slug}>
                <Link to={skillPath(h.slug)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {h.name} jobs
                </Link>
              </li>
            ))}
            <li>
              <Link to="/remote-jobs/skill"
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                All skills
              </Link>
            </li>
          </ul>
          {otherCats.length > 0 && (<>
          <h2 className="mt-10 text-xl text-ink">Other categories</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {otherCats.map((c) => (
              <li key={c.slug}>
                <Link to={`/remote-jobs/${c.slug}`}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {c.name.toLowerCase()} jobs
                </Link>
              </li>
            ))}
          </ul>
          </>)}
          <div className="mt-10"><NewsletterSignup id="category-newsletter" /></div>
        </section>
      </div>
    </Layout>
  );
};

export const RemoteCategoriesIndex = () => {
  const route = getStaticRoute("/remote-jobs")!;
  const meta = buildMeta({ title: route.title, description: route.description, path: "/remote-jobs" });
  const { data, isLoading } = useCategoryCounts(REMOTE_CATEGORIES);
  const counts = data?.counts;
  // Link only categories clearing HUB_MIN_JOBS (their noindex/sitemap
  // gate), matching the middleware; unknown counts link nothing.
  const live = REMOTE_CATEGORIES.filter((c) => (counts?.[c.slug]?.jobs ?? 0) >= HUB_MIN_JOBS);
  const empty = counts ? REMOTE_CATEGORIES.filter((c) => (counts[c.slug]?.jobs ?? 0) < HUB_MIN_JOBS) : [];
  const { data: lsData } = useCategoryCounts([
    ...LEVEL_HUBS.map((h) => ({ slug: `level:${h.slug}`, titleTerms: h.titleTerms })),
    ...SKILL_HUBS.map((h) => ({ slug: `skill:${h.slug}`, titleTerms: h.titleTerms })),
  ]);
  const lsCounts = lsData?.counts;
  const levelLinks = LEVEL_HUBS.filter((h) => (lsCounts?.[`level:${h.slug}`]?.jobs ?? 0) >= LEVEL_SKILL_MIN_JOBS);
  const skillLinks = SKILL_HUBS.filter((h) => (lsCounts?.[`skill:${h.slug}`]?.jobs ?? 0) >= LEVEL_SKILL_MIN_JOBS);

  return (
    <Layout>
      <Seo {...meta} jsonLd={[breadcrumbJsonLd([
        { name: "Home", path: "/" }, { name: "Categories", path: "/remote-jobs" },
      ])]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Categories
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Remote jobs by category</h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">
          Pick a field to see live fully remote roles, with worldwide eligibility
          labelled on every listing.
        </p>

        {live.length > 0 ? (
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {live.map((c) => (
              <li key={c.slug}>
                <Link to={`/remote-jobs/${c.slug}`}
                  className="group flex h-full flex-col rounded-[10px] border border-border bg-card p-5 transition-colors hover:border-primary/50 hover:bg-blue-50/60">
                  <span className="flex items-start justify-between gap-2 text-lg font-semibold text-ink group-hover:text-primary">
                    {c.name}
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                  </span>
                  <span className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{c.metaDescription}</span>
                  {counts?.[c.slug] && (
                    <span className="mt-3 text-[13px] font-medium tabular-nums text-ink-2">
                      {counts[c.slug].jobs.toLocaleString()} {counts[c.slug].jobs === 1 ? "job" : "jobs"}
                      {counts[c.slug].worldwide > 0 && <> · {counts[c.slug].worldwide.toLocaleString()} worldwide</>}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 rounded-[10px] border border-border bg-card px-6 py-10 text-center">
            <h2 className="text-xl">{isLoading ? "Loading categories…" : "Categories fill as roles arrive"}</h2>
            <p className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">
              Employers' hiring systems are regularly re-checked — categories
              appear here as soon as they have live roles.
            </p>
          </div>
        )}

        {empty.length > 0 && (
          <p className="mt-8 text-sm text-muted-foreground">
            Fewer than {HUB_MIN_JOBS} live roles right now in: {empty.map((c) => c.name).join(", ")}.
          </p>
        )}

        <section className="mt-12">
          {levelLinks.length > 0 && (<>
          <h2 className="text-xl text-ink">Remote jobs by level</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {levelLinks.map((h) => (
              <li key={h.slug}>
                <Link to={levelPath(h.slug)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {h.name} jobs
                </Link>
              </li>
            ))}
          </ul>
          </>)}
          {skillLinks.length > 0 && (<>
          <h2 className="mt-10 text-xl text-ink">Remote jobs by skill</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {skillLinks.map((h) => (
              <li key={h.slug}>
                <Link to={skillPath(h.slug)}
                  className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-primary">
                  Remote {h.name} jobs
                </Link>
              </li>
            ))}
          </ul>
          </>)}
        </section>

        <ContentSections sections={CATEGORIES_INDEX_GUIDE} className="mt-12" />
      </div>
    </Layout>
  );
};

export default RemoteCategoryPage;
