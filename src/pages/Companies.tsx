import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Search, MapPin } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { CompanyLogo } from "@/components/CompanyLogo";
import { JobBrowser } from "@/components/JobBrowser";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { Button } from "@/components/ui/button";
import { useCompanies, useCompany, type CompanyEvidence, type CompanySummary } from "@/hooks/useJobs";
import { buildMeta, breadcrumbJsonLd, HUB_MIN_JOBS, monthYearLabel } from "@/lib/seo";
import { companyPageJsonLd } from "@/lib/companySchema";
import { slugify } from "@/lib/locationLabel";
import { cn } from "@/lib/utils";
import { COMPANIES_INDEX_GUIDE, COMPANY_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { FoundersContacts } from "@/components/FoundersContacts";
import { MoneyHubLinks } from "@/components/MoneyHubLinks";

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
          <span className="block break-words font-semibold text-ink group-hover:text-primary">{co.company}</span>
          <span className="mt-0.5 block text-[13px] tabular-nums text-muted-foreground">
            {co.jobs ? <>{co.jobs} open {co.jobs === 1 ? "role" : "roles"}</> : "No open roles right now"}
            {co.worldwide > 0 && <> · {co.worldwide} worldwide</>}
          </span>
          {(co.city || co.country) && (
            <span className="mt-1 flex items-center gap-1 text-[13px] text-muted-foreground"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{[co.city, co.country].filter(Boolean).join(", ")}</span>
          )}
          {cats.length > 0 && (
            <span className="mt-1 block break-words text-[13px] text-muted-foreground">{cats.join(" · ")}</span>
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
  // Render cap: the full directory (~14k) stays loaded/searchable and
  // the total is the true count, but painting 14k tiles made the page
  // crawl. Show a page at a time; search/letter reset it.
  const [visible, setVisible] = useState(120);
  useEffect(() => { setVisible(120); }, [q, letter]);
  const meta = buildMeta({
    title: data?.total ? `${data.total.toLocaleString("en-US")} Companies That Hire Remotely \u2014 ${monthYearLabel()}` : "Companies That Hire Remotely",
    description: "The permanent directory of companies that have hired remotely on Eplicant: hiring companies first, how many roles each has open right now, and which are open worldwide. Companies stay listed when they are not hiring. Search free.",
    path: "/companies",
    // Indexable directory hub. Never noindex while loading: Google's
    // rendered DOM captured the loading-state noindex and excluded
    // /companies (2026-12-28 GSC audit). Middleware gates on the
    // permanent-directory total, which is far above HUB_MIN_JOBS.
    noindex: !isLoading && data != null && (data.total ?? companies.length) < HUB_MIN_JOBS,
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
          {isLoading
            ? <>Loading the live company directory…{" "}</>
            : data?.snapshot
            ? <>Showing a saved sample of {companies.length.toLocaleString()} companies while live data reloads.{" "}</>
            : <>{(data?.total ?? companies.length).toLocaleString()} companies in the permanent directory.{" "}</>}
          Companies stay listed here even when they are not hiring right now.
          Hiring companies come first, with live roles checked against the
          employer's own hiring system.
          {!data?.snapshot && data?.total != null && data.total > companies.length && (
            <> Showing the first {companies.length.toLocaleString()} of {data.total.toLocaleString()}.</>
          )}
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
                <strong className="font-semibold text-ink">{filtered.length.toLocaleString()}</strong> {filtered.length === 1 ? "company" : "companies"}
              </p>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filtered.slice(0, visible).map((co) => <CompanyTile key={co.company} co={co} />)}
              </ul>
              {filtered.length > visible && (
                <div className="mt-6 text-center">
                  <Button type="button" variant="outline" className="rounded-lg"
                    onClick={() => setVisible((v) => v + 240)}>
                    Show more companies ({(filtered.length - visible).toLocaleString()} more)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        <MoneyHubLinks heading="Hiring, by who can apply" excludeCompanies className="mt-12" />
        <ContentSections sections={COMPANIES_INDEX_GUIDE} className="mt-12" />
      </div>
    </Layout>
  );
};

const day = (v?: string | null) => (v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);

/**
 * Honest evidence block counted only from the company's live listings
 * (API evidence, same computation as SSR). No reviews/ratings exist and
 * the block says so; no pricing on this surface.
 */
export function CompanyEvidenceSection({ name, evidence, lastSeenAt, liveRoles = 0 }: {
  name: string; evidence: CompanyEvidence | null; lastSeenAt?: string | null; liveRoles?: number;
}) {
  const n = evidence?.live_roles ?? 0;
  const fresh = [day(evidence?.latest_update), day(evidence?.newest?.posted_at)]
    .filter(Boolean).sort().at(-1) ?? day(lastSeenAt);
  const linkCls = "font-medium text-primary hover:underline";
  return (
    <section aria-labelledby="company-evidence" className="mt-6 rounded-xl border border-border bg-card p-6">
      <h2 id="company-evidence" className="text-[1.375rem]">What we can verify about {name} right now</h2>
      {evidence && n > 0 ? (
        <>
          <p className="mt-2 text-[15px] tabular-nums text-ink-2">
            {name} has {n.toLocaleString()} live fully remote {n === 1 ? "role" : "roles"} on Eplicant
            {fresh && <>, with the latest listing activity on <time dateTime={fresh}>{fresh}</time></>}.
            Counted from those live listings:
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[15px] tabular-nums text-ink-2">
            <li><strong className="font-semibold text-ink">Salary stated:</strong>{" "}
              {evidence.salary_stated.toLocaleString()} of {n.toLocaleString()} live roles
              ({Math.round((evidence.salary_stated / n) * 100)}%) state a salary in the listing;
              the rest do not publish one.</li>
            <li><strong className="font-semibold text-ink">Who can apply:</strong>{" "}
              {evidence.eligibility.worldwide.toLocaleString()} open worldwide,{" "}
              {evidence.eligibility.named_place.toLocaleString()} labelled for a named place or region, and{" "}
              {evidence.eligibility.not_stated.toLocaleString()} with eligibility not stated beyond remote.
              Eligibility is set per role, so check the label on the role you want.</li>
            {evidence.newest && (
              <li><strong className="font-semibold text-ink">Newest posting:</strong>{" "}
                {evidence.newest.slug
                  ? <Link to={`/job/${evidence.newest.slug}`} className={linkCls}>{evidence.newest.title}</Link>
                  : evidence.newest.title}
                , posted <time dateTime={day(evidence.newest.posted_at) ?? undefined}>{day(evidence.newest.posted_at)}</time>.</li>
            )}
            {evidence.categories.length > 0 && (
              <li><strong className="font-semibold text-ink">Hiring areas</strong>{" "}
                (matched from role titles; a role can match more than one):{" "}
                {evidence.categories.map((c, i) => (
                  <span key={c.slug}>{i > 0 && ", "}
                    <Link to={`/remote-jobs/${c.slug}`} className={linkCls}>remote {c.name.toLowerCase()} jobs</Link> ({c.count})
                  </span>
                ))}.</li>
            )}
          </ul>
        </>
      ) : !evidence && liveRoles > 0 ? (
        <p className="mt-2 text-[15px] text-ink-2">
          {name} has {liveRoles.toLocaleString()} live {liveRoles === 1 ? "role" : "roles"} on
          Eplicant right now, but the salary, eligibility and category counts could not be
          loaded, so none are claimed here. The listings below are the evidence.
        </p>
      ) : (
        <p className="mt-2 text-[15px] text-ink-2">
          {name} has no live remote roles on Eplicant right now, so there is no current
          salary, eligibility or category evidence to report.
          {fresh && <> Its listings were last seen on Eplicant on <time dateTime={fresh}>{fresh}</time>.</>}
          {" "}New roles will appear here when it hires again.
        </p>
      )}
      <p className="mt-3 text-[15px] text-ink-2">
        Eplicant does not publish employee reviews or star ratings for {name}, and none are
        shown or implied here. This section is counted only from {name}'s live listings on
        Eplicant, so it says what the employer is hiring for right now, not what working
        there is like.
      </p>
      <p className="mt-3 text-[15px] text-ink-2">
        Before you apply: compare pay on the{" "}
        <Link to="/tools" className={linkCls}>remote salary insights</Link> page, prepare with the{" "}
        <Link to="/guides/remote-job-interview-tips" className={linkCls}>remote job interview guide</Link>,
        and run the checks in{" "}
        <Link to="/guides/find-legitimate-remote-jobs" className={linkCls}>how to find a legitimate remote job</Link>.
      </p>
    </section>
  );
}

export const CompanyPage = () => {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data, isLoading } = useCompanies();
  // Single-company detail carries the live-listing evidence (same
  // computation as the SSR page); the list summary alone cannot.
  const { data: detail, isLoading: detailLoading, isError: detailError } = useCompany(slug);
  const companies = data?.companies ?? [];
  const listed = companies.find((c) => slugify(c.company) === slug);
  const co = listed && detail ? { ...listed, ...detail } : listed ?? detail;
  const evidence = detail?.evidence ?? null;
  // Primary-copy live count from evidence when present (matches SSR);
  // the list summary count can include duplicate copies.
  const liveRoles = evidence?.live_roles ?? co?.jobs ?? 0;
  const name = co?.company ?? slug.replace(/-/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  const others = companies.filter((c) => c.company !== co?.company && c.jobs >= HUB_MIN_JOBS).slice(0, 9);
  const unknownCompany = !isLoading && !detailLoading && !co;
  const meta = buildMeta({
    title: `Remote Jobs at ${name}`,
    description: liveRoles
      ? evidence
        ? `${name} has ${liveRoles} live fully remote role${liveRoles === 1 ? "" : "s"} on Eplicant: ${evidence.salary_stated} state a salary, ${evidence.eligibility.worldwide} open worldwide. See every opening and who can apply.`
        : `${name} is hiring remotely for ${liveRoles} live role${liveRoles === 1 ? "" : "s"}. See every opening and where you can work from.`
      : `${name} has no live remote roles on Eplicant right now. See what can be verified from its listings and check back when it hires again.`,
    path: `/companies/${slug}`,
    // Thin company hub (< HUB_MIN_JOBS roles) or unknown/gone company (the
    // middleware serves 404/410; React must not re-render it indexable).
    noindex: isLoading || !co || liveRoles < HUB_MIN_JOBS,
  });

  if (unknownCompany) {
    return (
      <Layout>
        <Seo {...buildMeta({ title: "Company not found", description: "This company is not in the Eplicant directory.", path: `/companies/${slug}`, noindex: true })} />
        <div className="container py-16">
          <h1 className="text-3xl font-bold text-ink">Company not found</h1>
          <p className="mt-3 max-w-xl text-[15px] text-muted-foreground">
            This company is not in the Eplicant directory{detailError ? " (or its listing could not be loaded)" : ""}.
            Browse <Link className="font-medium text-primary hover:underline" to="/companies">companies hiring remotely</Link> instead.
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <Seo {...meta} jsonLd={[
        breadcrumbJsonLd([
          { name: "Home", path: "/" }, { name: "Companies", path: "/companies" }, { name, path: `/companies/${slug}` },
        ]),
        ...(co ? companyPageJsonLd({ ...co, evidence }, slug) : []),
      ]} />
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
                {liveRoles ? <>{liveRoles} open {liveRoles === 1 ? "role" : "roles"}</> : "No open roles right now"}
                {(evidence?.eligibility.worldwide ?? co.worldwide) > 0 && <> · {evidence?.eligibility.worldwide ?? co.worldwide} worldwide</>}
                {evidence && evidence.categories.length > 0 && <> · hiring in {evidence.categories.slice(0, 4).map((c) => c.name).join(", ")}</>}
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

        {co && !isLoading && (
          <CompanyEvidenceSection name={name} evidence={evidence} lastSeenAt={co.last_seen_at} liveRoles={liveRoles} />
        )}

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
            vars={{ company: co.company, count: liveRoles.toLocaleString() }}
            className="mt-12"
          />
        )}

        <MoneyHubLinks heading="More remote jobs, by who can apply" className="mt-12" />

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
