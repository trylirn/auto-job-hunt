import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Search, MapPin } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { CompanyLogo } from "@/components/CompanyLogo";
import { JobBrowser } from "@/components/JobBrowser";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { Button } from "@/components/ui/button";
import { useCompanies, type CompanySummary } from "@/hooks/useJobs";
import { buildMeta, breadcrumbJsonLd, HUB_MIN_JOBS } from "@/lib/seo";
import { slugify } from "@/lib/locationLabel";
import { cn } from "@/lib/utils";
import { COMPANIES_INDEX_GUIDE, COMPANY_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { FoundersContacts } from "@/components/FoundersContacts";

function CompanyTile({ co }: { co: CompanySummary }) {
  const cats = (co.categories ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3);
  return (
    <li>
      <Link to={`/companies/${slugify(co.company)}`}
        // Thin company hubs are noindex; nofollow keeps rendered-DOM crawl
        // focused on indexable hubs (humans can still click through).
        rel={co.jobs >= HUB_MIN_JOBS ? undefined : "nofollow"}
        className="group flex h-full items-start gap-3.5 rounded-[10px] border border-border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-blue-50/60">
        <CompanyLogo company={co.company} logo={co.company_logo}
          className="h-11 w-11 shrink-0 rounded-lg border border-border bg-white object-contain p-1" size={44} />
        <span className="min-w-0">
          <span className="block truncate font-semibold text-ink group-hover:text-primary">{co.company}</span>
          <span className="mt-0.5 block text-[13px] tabular-nums text-muted-foreground">
            {co.jobs ? <>{co.jobs} open {co.jobs === 1 ? "role" : "roles"}</> : "No open roles right now"}
            {co.worldwide > 0 && <> · {co.worldwide} worldwide</>}
          </span>
          {(co.city || co.country) && (
            <span className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{[co.city, co.country].filter(Boolean).join(", ")}</span>
          )}
          {cats.length > 0 && (
            <span className="mt-1 block truncate text-[13px] text-muted-foreground">{cats.join(" · ")}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

export const Companies = () => {
  const { data, isLoading, isError, refetch } = useCompanies();
  const [q, setQ] = useState("");
  const [letter, setLetter] = useState("");
  const companies = useMemo(() => data?.companies ?? [], [data]);
  const letters = useMemo(
    () => Array.from(new Set(companies.map((c) => c.company.trim()[0]?.toUpperCase()).filter(Boolean))).sort(),
    [companies]
  );
  const filtered = companies.filter((c) =>
    (!q || [c.company, c.city, c.country].some((v) => (v ?? '').toLowerCase().includes(q.trim().toLowerCase()))) &&
    (!letter || c.company.trim().toUpperCase().startsWith(letter))
  );
  const meta = buildMeta({
    title: "Companies Hiring Remotely Right Now",
    description: "Every company that has hired remotely on Eplicant, how many roles each has open right now, and which are open worldwide. Search free.",
    path: "/companies",
    // Thin until HUB_MIN_JOBS companies have live roles (middleware/sitemap agree).
    noindex: isLoading || companies.length < HUB_MIN_JOBS,
  });

  return (
    <Layout>
      <Seo {...meta} jsonLd={[breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Companies", path: "/companies" }])]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>Companies
        </nav>
        <h1 className="mt-3 text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Companies hiring remotely</h1>
        <p className="mt-3 max-w-2xl text-[1.0625rem] text-ink-2">
          Companies stay listed here even when they are not hiring right now.
          Hiring companies come first, with live roles checked against the
          employer's own hiring system.
        </p>

        <div className="relative mt-7 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="company-search" className="sr-only">Search companies by name, city or country</label>
          <input id="company-search" type="search" value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search by company name, city or country"
            className="h-12 w-full rounded-lg border border-input bg-card pl-10 pr-4 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>

        {letters.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-1" aria-label="Jump to letter">
            <button type="button" onClick={() => setLetter("")} aria-pressed={!letter}
              className={cn("h-11 min-w-11 rounded-lg px-3 text-sm font-semibold", !letter ? "bg-primary text-primary-foreground" : "text-ink-2 hover:bg-muted")}>
              All
            </button>
            {letters.map((l) => (
              <button key={l} type="button" onClick={() => setLetter(letter === l ? "" : l)} aria-pressed={letter === l}
                className={cn("h-11 min-w-11 rounded-lg px-2 text-sm font-semibold", letter === l ? "bg-primary text-primary-foreground" : "text-ink-2 hover:bg-muted")}>
                {l}
              </button>
            ))}
          </div>
        )}

        <div className="mt-6" aria-busy={isLoading}>
          {isLoading ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <li key={i} className="h-[5.5rem] animate-pulse rounded-[10px] border border-border bg-card" aria-hidden="true" />
              ))}
            </ul>
          ) : isError ? (
            <div className="rounded-[10px] border border-border bg-card px-6 py-10 text-center">
              <h2 className="text-lg">Companies couldn't be loaded</h2>
              <Button onClick={() => refetch()} className="mt-5 rounded-lg">Retry</Button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-[10px] border border-border bg-card px-6 py-10 text-center">
              <h2 className="text-xl">{companies.length ? "No companies match that search" : "Companies are on their way"}</h2>
              <p className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">
                {companies.length
                  ? "Try a shorter name, or clear the letter filter."
                  : "As employers' roles are found, the companies hiring remotely will appear here."}
              </p>
              {(q || letter) && (
                <Button className="mt-5 rounded-lg" onClick={() => { setQ(""); setLetter(""); }}>Clear search</Button>
              )}
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm tabular-nums text-muted-foreground" aria-live="polite">
                <strong className="font-semibold text-ink">{filtered.length}</strong> {filtered.length === 1 ? "company" : "companies"}
              </p>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.map((co) => <CompanyTile key={co.company} co={co} />)}
              </ul>
            </>
          )}
        </div>

        <ContentSections sections={COMPANIES_INDEX_GUIDE} className="mt-12" />
      </div>
    </Layout>
  );
};

export const CompanyPage = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data, isLoading } = useCompanies();
  const companies = data?.companies ?? [];
  const co = companies.find((c) => slugify(c.company) === slug);
  const name = co?.company ?? slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  const cats = (co?.categories ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const others = companies.filter((c) => c.company !== co?.company).slice(0, 6);
  const meta = buildMeta({
    title: `Remote Jobs at ${name}`,
    description: co?.jobs ? `${name} is hiring remotely for ${co.jobs} live role${co.jobs === 1 ? "" : "s"}. See every opening and where you can work from.` : `${name} has no live remote roles on Eplicant right now. See its profile and check back when it hires again.`,
    path: `/companies/${slug}`,
    // Thin company hub (< HUB_MIN_JOBS roles) or unknown/gone company (the
    // middleware serves 404/410; React must not re-render it indexable).
    noindex: isLoading || !co || co.jobs < HUB_MIN_JOBS,
  });

  return (
    <Layout>
      <Seo {...meta} jsonLd={[breadcrumbJsonLd([
        { name: "Home", path: "/" }, { name: "Companies", path: "/companies" }, { name, path: `/companies/${slug}` },
      ])]} />
      <div className="container py-10 md:py-14">
        <nav aria-label="Breadcrumb" className="text-[13px] text-muted-foreground">
          <Link to="/" className="hover:text-primary">Home</Link><span className="mx-1.5">/</span>
          <Link to="/companies" className="hover:text-primary">Companies</Link><span className="mx-1.5">/</span>{name}
        </nav>

        <header className="mt-4 flex items-start gap-4 rounded-xl border border-border bg-card p-6">
          <CompanyLogo company={name} logo={co?.company_logo}
            className="h-16 w-16 shrink-0 rounded-[10px] border border-border bg-white object-contain p-1.5" size={64} />
          <div className="min-w-0">
            <h1 className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Remote jobs at {name}</h1>
            {co ? (
              <p className="mt-2 text-[15px] tabular-nums text-ink-2">
                {co.jobs ? <>{co.jobs} open {co.jobs === 1 ? "role" : "roles"}</> : "No open roles right now"}
                {co.worldwide > 0 && <> · {co.worldwide} worldwide</>}
                {cats.length > 0 && <> · hiring in {cats.slice(0, 4).join(", ")}</>}
              </p>
            ) : !isLoading ? (
              <p className="mt-2 max-w-xl text-[15px] text-muted-foreground">
                {name} has no live roles on Eplicant right now — roles are removed when
                they close in the employer's hiring system. Browse other companies below,
                or get new roles by email.
              </p>
            ) : null}
          </div>
        </header>

        {co && (
          <div className="mt-6"><FoundersContacts company={co} name={name} /></div>
        )}

        {co && co.jobs > 0 && (
          <div className="mt-8">
            <JobBrowser fixedCompany={co.company} heading={`Open roles at ${name}`} />
          </div>
        )}

        {(!co || co.jobs === 0) && !isLoading && (
          <div className="mt-8">
            <NewsletterSignup id="company-newsletter" />
          </div>
        )}

        {co && co.jobs > 0 && (
          <ContentSections
            sections={COMPANY_GUIDE}
            vars={{ company: co.company, count: co.jobs.toLocaleString() }}
            className="mt-12"
          />
        )}

        {others.length > 0 && (
          <section className="mt-12" aria-labelledby="other-companies">
            <h2 id="other-companies" className="text-[1.375rem]">Other companies hiring remotely</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((o) => <CompanyTile key={o.company} co={o} />)}
            </ul>
          </section>
        )}
      </div>
    </Layout>
  );
};
