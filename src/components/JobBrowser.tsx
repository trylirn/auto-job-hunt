import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Globe2, Search, X } from "lucide-react";
import { useJobs } from "@/hooks/useJobs";
import { useDebounce } from "@/hooks/useDebounce";
import { JobRow, JobRowSkeleton } from "@/components/JobRow";
import { HiddenBanner } from "@/components/JobActions";
import { isHidden, useLocalJobs } from "@/lib/localJobs";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { Button } from "@/components/ui/button";
import { REMOTE_CATEGORIES } from "@/data/remoteCategories";
import { COUNTRY_HUBS } from "@/data/countryHubs";
import { REGION_HUB_SLUGS, hubPeopleIn } from "@/lib/seo";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 25;
const TYPES = ["Full-time", "Part-time", "Contract", "Freelance", "Internship", "Volunteer"];

interface Props {
  /** Fixed title terms (category pages) — hides the category select. */
  fixedTitleAny?: string[];
  /** Fixed company (company pages). */
  fixedCompany?: string;
  /** Fixed eligibility locationQuery (exact-question combo pages) — hides the location filter. */
  fixedLocation?: string;
  heading?: string;
  /** Show the zero-jobs launch panel instead of filtered-empty copy. */
  launchEmptyState?: boolean;
}

export function JobBrowser({ fixedTitleAny, fixedCompany, fixedLocation, heading, launchEmptyState }: Props) {
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const cat = params.get("cat") ?? "";
  const type = params.get("type") ?? "";
  const whereRaw = (params.get("where") || params.get("location") || params.get("country") || "").toLowerCase();
  const whereHub = COUNTRY_HUBS.find((h) =>
    h.slug === whereRaw ||
    (whereRaw === "worldwide" && h.slug === "usa-global") ||
    h.name.toLowerCase() === whereRaw ||
    h.locationQuery.toLowerCase() === whereRaw);
  const worldwide = whereHub?.slug === "usa-global";
  const location = fixedLocation ?? whereHub?.locationQuery ?? "";
  const salary = params.get("salary") === "1";
  const salaryMin = [50000,75000,100000,125000,150000,200000].includes(+(params.get("salaryMin")||0)) ? +(params.get("salaryMin")||0) : 0;
  const level = params.get("level") ?? "";
  const posted = ["24h","week","month"].includes(params.get("posted")||"") ? params.get("posted")! : "";
  const sort = ["closing","salary","posted_at"].includes(params.get("sort")||"") ? params.get("sort")! : "created_at";
  const page = Math.max(1, parseInt(params.get("page") || "1", 10) || 1);

  const [searchInput, setSearchInput] = useState(q);
  useEffect(() => { setSearchInput(q); }, [q]);
  const debounced = useDebounce(searchInput, 300);
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    if (debounced === q) return;
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      if (debounced) n.set("q", debounced); else n.delete("q");
      n.delete("page");
      return n;
    }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const setParam = (k: string, v: string) =>
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      if (v) n.set(k, v); else n.delete(k);
      if (k !== "page") n.delete("page");
      return n;
    });

  const titleAny = fixedTitleAny ?? REMOTE_CATEGORIES.find((c) => c.slug === cat)?.titleTerms ?? [];
  const query = {
    search: q, titleAny, jobType: type, page, pageSize: PAGE_SIZE,
    sortBy: sort as "created_at" | "posted_at" | "closing" | "salary", listingType: "jobs" as const,
    dateRange: posted as "24h" | "week" | "month" | "",
    company: fixedCompany ?? "", location, worldwide: false, salaryStated: salary, salaryMin, level,
  };
  const { data, isLoading, isError, refetch, isFetching } = useJobs(query);
  const { data: worldwideData } = useJobs({ ...query, page: 1, pageSize: 1, location: "", worldwide: true, countOnly: true });

  const jobs = data?.jobs ?? [];
  const local = useLocalJobs();
  const visibleJobs = jobs.filter((j) => !isHidden(j, local));
  const hiddenOnPage = jobs.length - visibleJobs.length;
  const total = data?.totalCount ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const worldwideCount = worldwide ? total : worldwideData?.totalCount;
  const anyFilter = !!(q || cat || type || whereHub || salary || salaryMin || level || posted || sort !== "created_at");
  const listTop = useRef<HTMLDivElement>(null);

  const goPage = (p: number) => {
    setParam("page", p <= 1 ? "" : String(p));
    listTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const clearAll = () => setParams((prev) => {
    const n = new URLSearchParams(prev);
    ["q", "cat", "type", "where", "location", "country", "salary", "salaryMin", "level", "posted", "sort", "page"].forEach((k) => n.delete(k));
    return n;
  });

  const pageWindow = useMemo(() => {
    const pages: (number | "…")[] = [];
    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) pages.push(p);
      else if (pages[pages.length - 1] !== "…") pages.push("…");
    }
    return pages;
  }, [page, totalPages]);

  const chip = (active: boolean) => cn(
    "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150",
    active ? "border-primary bg-primary text-primary-foreground"
           : "border-border bg-card text-ink-2 hover:border-primary/50 hover:text-ink");
  const selectCls = "h-11 max-w-full shrink-0 rounded-full border border-border bg-card px-3 text-base sm:text-sm font-medium text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div ref={listTop} className="scroll-mt-36">
      {heading && <h2 className="text-[1.375rem] md:text-[1.625rem]">{heading}</h2>}

      {/* Toolbar (spec §6.4) */}
      <div className="sticky top-14 z-40 -mx-4 sm:top-[60px] bg-background/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="job-search" className="sr-only">Search title, company or keyword</label>
          <input id="job-search" type="search" value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title, company or keyword"
            className="h-12 w-full rounded-lg border border-input bg-card pl-10 pr-12 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          {searchInput && (
            <button type="button" aria-label="Clear search" onClick={() => setSearchInput("")}
              className="absolute right-0.5 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-ink">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div className="mt-2.5 flex max-w-full gap-2 overflow-x-auto pb-1 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {!fixedLocation && (
            <>
              <button type="button" aria-pressed={worldwide}
                onClick={() => setParam("where", worldwide ? "" : "worldwide")}
                className={cn(chip(worldwide), worldwide && "border-green-700 bg-green-700 text-white")}>
                <Globe2 className="h-4 w-4" aria-hidden="true" />Worldwide only
              </button>
              <label htmlFor="filter-where" className="sr-only">Who can apply (country or region)</label>
              <select id="filter-where" aria-label="Who can apply: country, region or worldwide"
                value={whereHub?.slug ?? ""}
                onChange={(e) => setParam("where", e.target.value === "usa-global" ? "worldwide" : e.target.value)}
                className={cn(selectCls, "min-w-[11rem] flex-1 sm:flex-none")}>
                <option value="">Any eligibility</option>
                <option value="usa-global">Open worldwide</option>
                <optgroup label="Open to people in…">
                  {COUNTRY_HUBS.filter((h) => h.slug !== "usa-global" && !REGION_HUB_SLUGS.has(h.slug))
                    .map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}
                </optgroup>
                <optgroup label="Regions">
                  {COUNTRY_HUBS.filter((h) => REGION_HUB_SLUGS.has(h.slug))
                    .map((h) => <option key={h.slug} value={h.slug}>{h.name}</option>)}
                </optgroup>
              </select>
            </>
          )}
          {!fixedTitleAny && (
            <>
              <label htmlFor="filter-category" className="sr-only">Category</label>
              <select id="filter-category" value={cat} onChange={(e) => setParam("cat", e.target.value)} className={selectCls}>
                <option value="">All categories</option>
                {REMOTE_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </select>
            </>
          )}
          <label htmlFor="filter-type" className="sr-only">Employment type</label>
          <select id="filter-type" value={type} onChange={(e) => setParam("type", e.target.value)} className={selectCls}>
            <option value="">All types</option>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <label htmlFor="filter-salary" className="sr-only">Minimum salary (USD): stated range starts at or above</label>
          <select id="filter-salary" value={salaryMin ? String(salaryMin) : salary ? "stated" : ""}
            onChange={(e) => { const v=e.target.value; setParams((prev)=>{const n=new URLSearchParams(prev); n.delete("salary"); n.delete("salaryMin"); n.delete("page"); if(v==="stated")n.set("salary","1"); else if(v)n.set("salaryMin",v); return n;}); }}
            className={selectCls}>
            <option value="">Any salary</option>
            <option value="stated">Salary stated</option>
            {[50000,75000,100000,125000,150000,200000].map((v)=><option key={v} value={v}>Pays ${v/1000}k+ USD</option>)}
          </select>
          <label htmlFor="filter-level" className="sr-only">Seniority</label>
          <select id="filter-level" value={level} onChange={(e)=>setParam("level",e.target.value)} className={selectCls}>
            <option value="">All levels</option>
            {["Entry / Junior","Mid","Senior","Lead / Staff","Director+"].map((v)=><option key={v} value={v}>{v}</option>)}
          </select>
          <label htmlFor="filter-posted" className="sr-only">Posted</label>
          <select id="filter-posted" value={posted} onChange={(e)=>setParam("posted",e.target.value)} className={selectCls}>
            <option value="">Any time</option>
            <option value="24h">Last 24 hours</option>
            <option value="week">Last 7 days</option>
            <option value="month">Last 30 days</option>
          </select>
          <label htmlFor="filter-sort" className="sr-only">Sort</label>
          <select id="filter-sort" value={sort} onChange={(e) => setParam("sort", e.target.value === "created_at" ? "" : e.target.value)} className={selectCls}>
            <option value="created_at">Recently added</option>
            <option value="posted_at">Recently posted</option>
            <option value="closing">Closing soon</option>
            <option value="salary">Highest salary</option>
          </select>
          {anyFilter && (
            <button type="button" onClick={clearAll}
              className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-medium text-primary underline-offset-2 hover:underline">
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Result count */}
      {!isLoading && !isError && total > 0 && (
        <p className="mt-2 text-sm tabular-nums text-muted-foreground" aria-live="polite">
          <strong className="font-semibold text-ink">{total.toLocaleString()} {total === 1 ? "job" : "jobs"}</strong>
          {whereHub && !fixedLocation && (
            <> · open to {hubPeopleIn(whereHub)}</>
          )}
          {!worldwide && worldwideCount !== undefined && worldwideCount > 0 && (
            <> · {worldwideCount.toLocaleString()} worldwide</>
          )}
          {isFetching && <> · updating…</>}
        </p>
      )}

      {!isLoading && !isError && <HiddenBanner hiddenOnPage={hiddenOnPage} className="mt-2" />}

      <div className="mt-3" aria-busy={isLoading}>
        {isLoading ? (
          <div className="job-list">{Array.from({ length: 6 }).map((_, i) => <JobRowSkeleton key={i} />)}</div>
        ) : isError ? (
          <div className="rounded-[10px] border border-border bg-card px-5 py-10 text-center sm:px-6">
            <h3 className="text-lg">Jobs couldn't be loaded</h3>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              Something went wrong reaching the job list. Your filters are still set — try again in a moment.
            </p>
            <Button onClick={() => refetch()} className="mt-5 rounded-lg">Retry</Button>
          </div>
        ) : jobs.length === 0 ? (
          launchEmptyState && !anyFilter ? (
            <div className="rounded-[10px] border border-border bg-card px-5 py-10 text-center sm:px-6">
              <h3 className="text-xl">First listings are on their way</h3>
              <p className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">
                Eplicant regularly checks employers' hiring systems — new roles
                will appear here as they're found.
              </p>
              <div className="mx-auto mt-6 max-w-lg text-left">
                <NewsletterSignup id="empty-newsletter" />
              </div>
              <Button asChild variant="outline" className="mt-5 rounded-lg">
                <Link to="/submit">Post job / List company</Link>
              </Button>
            </div>
          ) : (
            <div className="rounded-[10px] border border-border bg-card px-5 py-10 text-center sm:px-6">
              <h3 className="text-xl">
                {q ? <>No jobs match “{q}” yet</> : "No jobs match those filters yet"}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">
                New roles are added as employers publish them. Try widening the search,
                or browse by category instead.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {anyFilter && <Button onClick={clearAll} className="rounded-lg">Clear filters</Button>}
                {whereHub && !fixedLocation && (
                  <Button variant="outline" className="rounded-lg" onClick={() => setParam("where", "")}>
                    Show roles for every eligibility
                  </Button>
                )}
                <Button asChild variant="outline" className="rounded-lg">
                  <Link to="/remote-jobs">Browse categories</Link>
                </Button>
              </div>
            </div>
          )
        ) : visibleJobs.length === 0 ? (
          <div className="rounded-[10px] border border-border bg-card px-5 py-10 text-center sm:px-6">
            <h3 className="text-xl">Every job on this page is hidden</h3>
            <p className="mx-auto mt-2 max-w-md text-[15px] text-muted-foreground">
              You hid these roles or their companies on this browser. Unhide them any time in your tracker.
            </p>
            <Button asChild className="mt-5 rounded-lg"><Link to="/tracker#hidden">Manage hidden jobs</Link></Button>
          </div>
        ) : (
          <div className="job-list">
            {visibleJobs.map((job) => <JobRow key={job.id} job={job} hideCategory={!!fixedTitleAny} />)}
          </div>
        )}
      </div>

      {totalPages > 1 && jobs.length > 0 && (
        <nav aria-label="Job list pages" className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => goPage(page - 1)} className="rounded-lg">
            Previous
          </Button>
          {pageWindow.map((p, i) =>
            p === "…" ? (
              <span key={`e${i}`} className="px-1 text-muted-foreground" aria-hidden="true">…</span>
            ) : (
              <button key={p} type="button" onClick={() => goPage(p)} aria-current={p === page ? "page" : undefined}
                className={cn("h-11 min-w-11 rounded-lg px-2 text-sm font-medium tabular-nums transition-colors",
                  p === page ? "bg-primary text-primary-foreground" : "text-ink-2 hover:bg-muted")}>
                {p}
              </button>
            )
          )}
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => goPage(page + 1)} className="rounded-lg">
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
