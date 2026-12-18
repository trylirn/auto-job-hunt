import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ExternalLink, FileCheck2, Globe2, Mail, Search } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { JobBrowser } from "@/components/JobBrowser";
import { SponsoredCards } from "@/components/SponsoredCards";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { CompanyLogo } from "@/components/CompanyLogo";
import { useListingStats } from "@/hooks/useListingStats";
import { useCategoryCounts, useCompanies } from "@/hooks/useJobs";
import { buildMeta, faqJsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getStaticRoute } from "@/lib/routes";
import { slugify } from "@/lib/locationLabel";
import { HOME_FAQS } from "@/data/homeFaqs";
import { HOME_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { REMOTE_CATEGORIES } from "@/data/remoteCategories";
import { HOME_LOCATION_SLUGS, HOME_REMOTE_CATEGORY_SLUGS, HOME_TOP_COMPANIES } from "@/data/homeInternalLinks";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";

const Index = () => {
  const route = getStaticRoute("/")!;
  const meta = buildMeta({ title: route.title, description: route.description, path: "/" });
  const { data: stats } = useListingStats();
  const { data: countsData } = useCategoryCounts(REMOTE_CATEGORIES);
  const { data: companiesData } = useCompanies();
  const [params, setParams] = useSearchParams();
  const [heroQ, setHeroQ] = useState(params.get("q") ?? "");
  const [heroCat, setHeroCat] = useState(params.get("cat") ?? "");

  const counts = countsData?.counts ?? {};
  const liveCategories = REMOTE_CATEGORIES.filter((c) => (counts[c.slug]?.jobs ?? 0) >= 1);
  const heroCategories = HOME_REMOTE_CATEGORY_SLUGS
    .map((slug) => REMOTE_CATEGORIES.find((c) => c.slug === slug))
    .filter((c) => c && (counts[c.slug]?.jobs ?? 0) >= 1);
  const companies = (companiesData?.companies ?? []).slice(0, 8);

  const freshness: string[] = [];
  if (stats?.jobs) freshness.push(`${stats.jobs.toLocaleString()} live jobs`);
  if (stats?.worldwide) freshness.push(`${stats.worldwide.toLocaleString()} worldwide`);
  if (stats?.companies) freshness.push(`${stats.companies.toLocaleString()} companies`);
  if (stats?.lastChecked) {
    const d = new Date(stats.lastChecked.replace(" ", "T") + (stats.lastChecked.endsWith("Z") ? "" : "Z"));
    if (!isNaN(d.getTime()))
      freshness.push(`last checked ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" })} UTC`);
  }

  const submitHero = (e: React.FormEvent) => {
    e.preventDefault();
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      if (heroQ.trim()) n.set("q", heroQ.trim()); else n.delete("q");
      if (heroCat) n.set("cat", heroCat); else n.delete("cat");
      n.delete("page");
      return n;
    });
    document.getElementById("jobs")?.scrollIntoView({ behavior: "smooth" });
  };

  const setFilter = (k: string, v: string) => {
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      if (n.get(k) === v) n.delete(k); else n.set(k, v);
      n.delete("page");
      return n;
    });
    document.getElementById("jobs")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Layout>
      <Seo {...meta} jsonLd={[organizationJsonLd, websiteJsonLd, faqJsonLd(HOME_FAQS)]} />

      {/* Hero (spec §7.1) */}
      <section className="border-b border-border bg-card">
        <div className="container py-8 sm:py-10 md:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary">
            Worldwide-remote jobs
          </p>
          <h1 className="mt-3 max-w-3xl text-[clamp(2rem,9vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">
            Remote jobs labelled by <span className="text-primary">who can apply</span>.
          </h1>
          <p className="mt-4 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-2">
            Eplicant collects live roles from employers' own hiring systems and labels
            every one by who can apply: worldwide, a named region, or a named country.
            No guesswork, no stale posts.
          </p>

          <div className="mt-6 max-w-3xl rounded-xl border border-primary/20 bg-blue-50/70 p-4 sm:mt-7 sm:p-5">
            <p className="text-base font-bold text-ink">Get new remote jobs in your inbox</p>
            <p className="mb-3 mt-1 text-sm text-ink-2">Subscribe to the free Eplicant newsletter — weekly digest, no spam.</p>
            <NewsletterSignup variant="inline" id="hero-newsletter" />
          </div>

          <form onSubmit={submitHero} className="mt-6 flex max-w-3xl flex-col gap-2 sm:mt-7 sm:flex-row" role="search">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <label htmlFor="hero-search" className="sr-only">Search jobs</label>
              <input id="hero-search" type="search" value={heroQ} onChange={(e) => setHeroQ(e.target.value)}
                placeholder="Job title, company or keyword"
                className="h-14 w-full rounded-xl border border-input bg-card pl-12 pr-4 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <label htmlFor="hero-category" className="sr-only">Category</label>
            <select id="hero-category" value={heroCat} onChange={(e) => setHeroCat(e.target.value)}
              className="h-12 w-full max-w-full rounded-xl border border-input bg-card px-3 text-base font-medium text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-14 sm:w-auto sm:text-[15px]">
              <option value="">All categories</option>
              {REMOTE_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            <button type="submit"
              className="h-12 w-full shrink-0 rounded-xl bg-primary px-7 sm:h-14 sm:w-auto text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-[hsl(208_80%_29%)]">
              Search jobs
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setFilter("where", "worldwide")} aria-pressed={params.get("where") === "worldwide"}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-green-700/40 bg-green-50 px-3.5 text-sm font-semibold text-green-700 transition-colors hover:bg-green-50/70">
              <Globe2 className="h-4 w-4" aria-hidden="true" />Worldwide only
            </button>
            {heroCategories.map((c) => c && (
              <button key={c.slug} type="button" onClick={() => setFilter("cat", c.slug)} aria-pressed={params.get("cat") === c.slug}
                className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-3.5 text-sm font-medium text-ink-2 transition-colors hover:border-primary/50 hover:text-ink">
                {c.name}
              </button>
            ))}
          </div>

          {freshness.length > 0 && (
            <p className="mt-6 text-sm tabular-nums text-muted-foreground">{freshness.join(" · ")}</p>
          )}
        </div>
      </section>

      {/* Latest jobs */}
      <div id="jobs" className="container scroll-mt-24 py-10 md:py-12">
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
                    <span className="block truncate font-semibold text-ink group-hover:text-primary">{co.company}</span>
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
              body: "Members unlock the apply link on every listing, and it opens the company's own posting. Founder & HR contacts are available for some companies now and coming soon for more, rolling out in batches. There is no fee per application.",
              cta: "See what members get", href: "/pricing" },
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
            {HOME_FAQS.map((faq) => (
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

      {/* Browse links (homeInternalLinks — shared with SEO renderer) */}
      <nav aria-label="Browse remote jobs" className="border-t border-border">
        <div className="container grid gap-8 py-10 text-[13px] sm:grid-cols-3">
          <div>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Categories</h2>
            <ul className="space-y-0.5">
              {HOME_REMOTE_CATEGORY_SLUGS.map((slug) => {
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
              {HOME_LOCATION_SLUGS.map((slug) => {
                const hub = COUNTRY_HUBS.find((h) => h.slug === slug);
                return hub ? (
                  <li key={slug}><Link to={`/jobs/in/${slug}`} className="flex min-h-11 items-center text-muted-foreground hover:text-primary">
                    Remote jobs in {hub.name}</Link></li>
                ) : null;
              })}
            </ul>
          </div>
          <div>
            <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">Companies</h2>
            <ul className="space-y-0.5">
              {HOME_TOP_COMPANIES.map((name) => (
                <li key={name}><Link to={`/companies/${slugify(name)}`} className="flex min-h-11 items-center text-muted-foreground hover:text-primary">
                  Remote jobs at {name}</Link></li>
              ))}
            </ul>
          </div>
        </div>
      </nav>
    </Layout>
  );
};

export default Index;
