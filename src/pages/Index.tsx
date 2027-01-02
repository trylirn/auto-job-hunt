import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ArrowRight, ArrowUpRight, ExternalLink, FileCheck2, Mail, Search } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { JobBrowser } from "@/components/JobBrowser";
import { SponsoredCards } from "@/components/SponsoredCards";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { CompanyLogo } from "@/components/CompanyLogo";
import { useListingStats } from "@/hooks/useListingStats";
import { useCategoryCounts, useCompanies } from "@/hooks/useJobs";
import { HUB_MIN_JOBS, buildMeta, dedupeFaqs, faqJsonLd, homeTitle, monthYearLabel, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";
import { slugify } from "@/lib/locationLabel";
import { HOME_FAQS } from "@/data/homeFaqs";
import { DIRECT_ANSWER_FAQS } from "@/data/comparisons";
import { HOME_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { REMOTE_CATEGORIES } from "@/data/remoteCategories";
import { HOME_LOCATION_SLUGS, HOME_REMOTE_CATEGORY_SLUGS, HOME_SEGMENT_LINKS, HOME_TOP_COMPANIES } from "@/data/homeInternalLinks";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import { MoneyHubLinks } from "@/components/MoneyHubLinks";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";

const Index = () => {
  const route = getStaticRoute("/")!;
  const { data: stats } = useListingStats();
  const liveJobs = !stats?.snapshot && stats?.jobs ? stats.jobs : 0;
  const meta = buildMeta({
    title: homeTitle(liveJobs),
    description: liveJobs
      ? `${liveJobs.toLocaleString("en-US")} live fully remote jobs (${monthYearLabel()}), each labelled worldwide, region or country, so you only open jobs you can actually apply to. Search free.`
      : route.description,
    path: "/",
  });
  const { data: countsData } = useCategoryCounts(REMOTE_CATEGORIES);
  const { data: companiesData } = useCompanies();

  const counts = countsData?.counts ?? {};
  // Footer discovery links follow the same thin-hub gate as browse sections,
  // sitemap and bot prerender: link a hub only at HUB_MIN_JOBS+ live jobs,
  // and link nothing while counts are unknown.
  const { data: hubCounts } = useQuery({
    queryKey: ["hub-counts"],
    queryFn: async () => (await api<{ counts: Record<string, number> }>("/api/hub-counts")).counts,
    staleTime: 5 * 60 * 1000,
  });
  const liveCategories = REMOTE_CATEGORIES.filter((c) => (counts[c.slug]?.jobs ?? 0) >= HUB_MIN_JOBS);
  const companies = (companiesData?.companies ?? []).filter((co) => co.jobs >= HUB_MIN_JOBS).slice(0, 8);

  const freshness: string[] = [];
  if (stats?.snapshot) freshness.push("Live counts refreshing — showing a cached sample");
  else if (stats?.jobs) freshness.push(`${stats.jobs.toLocaleString()} live fully remote jobs`);
  if (!stats?.snapshot && stats?.worldwide) freshness.push(`${stats.worldwide.toLocaleString()} worldwide`);
  if (!stats?.snapshot && stats?.companies) freshness.push(`${stats.companies.toLocaleString()} companies`);
  if (!stats?.snapshot && stats?.lastChecked) {
    const d = new Date(stats.lastChecked.replace(" ", "T") + (stats.lastChecked.endsWith("Z") ? "" : "Z"));
    if (!isNaN(d.getTime())) {
      const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
      const ago = mins < 2 ? "just now" : mins < 60 ? `${mins} min ago` : mins < 2880 ? `${Math.round(mins / 60)}h ago` : `${Math.round(mins / 1440)}d ago`;
      freshness.push(`feeds checked hourly · latest job posted ${ago}`);
    }
  }


  return (
    <Layout>
      <Seo {...meta} jsonLd={[organizationJsonLd, websiteJsonLd, faqJsonLd([...DIRECT_ANSWER_FAQS, ...HOME_FAQS])]} />

      {/* Compact hero: jobs start on the first screen */}
      <section className="border-b border-border bg-card">
        <div className="container grid items-center gap-4 py-5 md:grid-cols-[1.35fr_1fr] md:gap-8 md:py-6">
          <div>
            <h1 className="max-w-2xl text-[clamp(1.65rem,4vw,2.5rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
              Global remote jobs labelled by <span className="text-primary">who can apply</span>.
            </h1>
            <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-ink-2">
              A global board for every continent: live roles from employers' own hiring systems, labelled worldwide,
              by region, or by country. No guesswork, no stale posts.
            </p>
            {freshness.length > 0 && (
              <p className="mt-2.5 text-sm font-medium tabular-nums text-muted-foreground">{freshness.join(" · ")}</p>
            )}
          </div>
          <div className="rounded-xl border border-primary/20 bg-blue-50/70 p-3.5 sm:p-4">
            <p className="text-sm font-bold text-ink">Get new remote jobs in your inbox</p>
            <p className="mb-2.5 mt-0.5 text-[13px] text-ink-2">Free weekly digest, no spam.</p>
            <NewsletterSignup variant="inline" id="hero-newsletter" />
          </div>
        </div>
      </section>

      {/* Latest jobs */}
      <div id="jobs" className="container scroll-mt-24 py-5 md:py-6">
        <SponsoredCards />
        <JobBrowser heading="Latest jobs" launchEmptyState />
      </div>

      {/* Browse by category */}
      {liveCategories.length >= 4 ? (
        <section className="container py-6 md:py-8" aria-labelledby="browse-categories">
          <div className="flex items-end justify-between gap-4">
            <h2 id="browse-categories" className="text-[1.375rem] md:text-[1.625rem]">Browse by category</h2>
            <Link to="/remote-jobs" className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary hover:underline">
              All categories →
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
            {liveCategories.map((c) => (
              <li key={c.slug}>
                <Link to={`/remote-jobs/${c.slug}`}
                  className="group flex h-full flex-col rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-blue-50/60">
                  <span className="flex items-start justify-between gap-2 font-semibold text-ink group-hover:text-primary">
                    {c.name}
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                  </span>
                  <span className="mt-1.5 text-[13px] tabular-nums text-muted-foreground">
                    {counts[c.slug].jobs.toLocaleString()} {counts[c.slug].jobs === 1 ? "job" : "jobs"}
                    {counts[c.slug].worldwide > 0 && <> · {counts[c.slug].worldwide.toLocaleString()} worldwide</>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : liveCategories.length > 0 ? (
        <section className="container py-6" aria-labelledby="browse-categories">
          <h2 id="browse-categories" className="text-[1.375rem]">Browse by category</h2>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            {liveCategories.map((c) => (
              <li key={c.slug}>
                <Link to={`/remote-jobs/${c.slug}`} className="font-medium text-primary hover:underline">
                  Remote {c.name.toLowerCase()} jobs
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Browse by company */}
      {companies.length >= 6 && (
        <section className="container py-6 md:py-8" aria-labelledby="browse-companies">
          <div className="flex items-end justify-between gap-4">
            <h2 id="browse-companies" className="text-[1.375rem] md:text-[1.625rem]">Companies hiring remotely</h2>
            <Link to="/companies" className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary hover:underline">
              All companies →
            </Link>
          </div>
          <ul className="mt-5 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-4">
            {companies.map((co) => (
              <li key={co.company}>
                <Link to={`/companies/${slugify(co.company)}`}
                  className="group flex h-full items-center gap-3 rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-blue-50/60">
                  <CompanyLogo company={co.company} logo={co.company_logo}
                    className="h-11 w-11 shrink-0 rounded-lg border border-border bg-white object-contain p-1" size={44} />
                  <span className="min-w-0">
                    <span className="block break-words font-semibold text-ink group-hover:text-primary">{co.company}</span>
                    <span className="block text-[13px] tabular-nums text-muted-foreground">
                      {co.jobs} open {co.jobs === 1 ? "role" : "roles"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* How it works */}
      <section className="container py-10 md:py-12" aria-labelledby="how-it-works">
        <h2 id="how-it-works" className="text-[1.375rem] md:text-[1.625rem]">How Eplicant works</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Search, title: "Find a role",
              body: "Filter remote jobs by title, category and who can actually apply — worldwide, a named region, or your country — then open the ones that fit.",
              cta: "Search jobs", href: "#jobs" },
            { icon: FileCheck2, title: "Tailor your resume",
              body: "Compare your resume with the posting, see the keywords and gaps, and add examples that show how you meet the requirements.",
              cta: "Check your resume", href: "/resume-check" },
            { icon: ExternalLink, title: "Apply on the company's site",
              body: "The apply link on every listing is free for everyone, and it opens the company's own posting. Founder & HR contacts are available for some companies now and coming soon for more, rolling out in batches. There is no fee per application.",
              cta: "See pricing", href: "/pricing" },
            { icon: Mail, title: "Let new jobs come to you",
              body: "Get the free weekly newsletter with new remote roles and roles closing soon, so you do not have to keep checking the board.",
              cta: "Get the newsletter", href: "/newsletter" },
          ].map((step, i) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] bg-blue-50 text-primary">
                <step.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-bold tabular-nums text-muted-foreground">0{i + 1}</p>
                <h3 className="mt-0.5 text-[1.0625rem] text-ink">{step.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">{step.body}</p>
                {step.href.startsWith("#") ? (
                  <a href={step.href} className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
                    {step.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <Link to={step.href} className="mt-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
                    {step.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="container pb-4">
        <NewsletterSignup id="home-newsletter" />
      </div>

      <section className="container py-6 md:py-8">
        <ContentSections sections={HOME_GUIDE} />
      </section>

      {/* GEO direct answers: long-form problem questions, visible + schema */}
      <section className="container py-10 md:py-12" aria-labelledby="home-direct-answers">
        <h2 id="home-direct-answers" className="text-[1.375rem] md:text-[1.625rem]">Direct answers, before you apply</h2>
        {stats && !stats.snapshot && stats.jobs > 0 && (
          <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-muted-foreground">
            {stats.jobs.toLocaleString()} live fully remote jobs are listed right now, alongside {stats.companies.toLocaleString()} companies in the permanent company directory, {stats.worldwide.toLocaleString()} of them explicitly open worldwide; every other role is labelled by the region or countries the employer stated.
          </p>
        )}
        <dl className="mt-6 grid gap-6 md:grid-cols-2">
          {dedupeFaqs(DIRECT_ANSWER_FAQS).map((faq) => (
            <div key={faq.question} className="rounded-[10px] border border-border bg-card p-5">
              <dt className="font-semibold text-ink">{faq.question}</dt>
              <dd className="mt-2 text-[15px] leading-relaxed text-muted-foreground">{faq.answer}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-6 text-[15px] text-muted-foreground">
          Start here: <Link className="font-medium text-primary hover:underline" to="/jobs/in">remote jobs by country</Link> ·{" "}
          <Link className="font-medium text-primary hover:underline" to="/companies">companies hiring remotely</Link> ·{" "}
          <Link className="font-medium text-primary hover:underline" to="/resume-check">AI resume check</Link> ·{" "}
          <Link className="font-medium text-primary hover:underline" to="/answers">Is Eplicant legit?</Link>
        </p>
      </section>

      {/* FAQ */}
      <section className="container py-10 md:py-12" aria-labelledby="home-faq">
        <div className="grid gap-8 md:grid-cols-[1fr_1.7fr]">
          <div>
            <h2 id="home-faq" className="text-[1.375rem] md:text-[1.625rem]">Frequently asked questions</h2>
            <Link to="/about" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              More about Eplicant <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <Accordion type="single" collapsible defaultValue={typeof window !== "undefined" && window.innerWidth >= 768 ? HOME_FAQS[0].question : undefined} className="w-full">
            {dedupeFaqs(HOME_FAQS).map((faq) => (
              <AccordionItem key={faq.question} value={faq.question}>
                <AccordionTrigger className="text-left text-[1.0625rem] font-semibold text-ink">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-[15px] leading-relaxed text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      <section className="container py-10 md:py-12" aria-labelledby="home-compare">
        <h2 id="home-compare" className="text-[1.375rem] md:text-[1.625rem]">Comparing remote job boards?</h2>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">
          Honest comparisons — including where the other board wins and where applying is free.
        </p>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
          <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/alternatives">Remote job board alternatives</Link></li>
          <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/vs/remotive">Eplicant vs Remotive</Link></li>
          <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/vs/remoteok">Eplicant vs Remote OK</Link></li>
          <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/vs/we-work-remotely">Eplicant vs We Work Remotely</Link></li>
          <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/vs/wellfound">Eplicant vs Wellfound</Link></li>
          <li><Link className="inline-flex min-h-11 items-center font-medium text-primary hover:underline" to="/answers">Is Eplicant legit?</Link></li>
        </ul>
      </section>

      <div className="container py-8">
        <MoneyHubLinks heading="Start where you can actually apply" />
      </div>

      {/* Browse links (homeInternalLinks — shared with SEO renderer) */}
      <nav aria-label="Browse remote jobs" className="border-t border-border">
        <div className="container grid gap-8 py-10 text-[13px] sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Categories</h2>
            <ul className="space-y-0.5">
              {HOME_REMOTE_CATEGORY_SLUGS.filter((slug) => (counts[slug]?.jobs ?? 0) >= HUB_MIN_JOBS).map((slug) => {
                const c = REMOTE_CATEGORIES.find((r) => r.slug === slug);
                return c ? (
                  <li key={slug}><Link to={`/remote-jobs/${slug}`} className="flex min-h-11 items-center text-muted-foreground hover:text-primary">
                    Remote {c.name.toLowerCase()} jobs</Link></li>
                ) : null;
              })}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Countries</h2>
            <ul className="space-y-0.5">
              {HOME_LOCATION_SLUGS.filter((slug) => (hubCounts?.[slug] ?? 0) >= HUB_MIN_JOBS).map((slug) => {
                const hub = COUNTRY_HUBS.find((h) => h.slug === slug);
                return hub ? (
                  <li key={slug}><Link to={`/jobs/in/${slug}`} className="flex min-h-11 items-center text-muted-foreground hover:text-primary">
                    {slug === "usa-global" ? "Worldwide-labelled remote jobs" : `Remote jobs in ${hub.name}`}</Link></li>
                ) : null;
              })}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Segments &amp; events</h2>
            <ul className="space-y-0.5">
              {HOME_SEGMENT_LINKS.map(([to, label]) => (
                <li key={to}><Link to={to} className="flex min-h-11 items-center text-muted-foreground hover:text-primary">{label}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Companies</h2>
            <ul className="space-y-0.5">
              {HOME_TOP_COMPANIES.map((name) => {
                const live = (companiesData?.companies ?? []).some((co) => co.company === name && co.jobs >= HUB_MIN_JOBS);
                return (
                <li key={name}><Link to={live ? `/companies/${slugify(name)}` : "/companies"} className="flex min-h-11 items-center text-muted-foreground hover:text-primary">
                  Remote jobs at {name}</Link></li>
                );
              })}
            </ul>
          </div>
        </div>
      </nav>
    </Layout>
  );
};

export default Index;
