import { useEffect, useRef, useState } from "react";
import { useParams, Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Seo } from "@/components/Seo";
import { useJobBySlug, useJob, usePrimaryJob, useSimilarJobs, useCompany } from "@/hooks/useJobs";
import {
  absoluteUrl, jobClosedAt, jobIsClosed, jobIsIndexable, jobMetaDescription,
  displaySalary, jobPath as buildJobPath, jobPostingJsonLd, jobTitleTag,
} from "@/lib/seo";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ExternalLink, Flag, ShieldCheck } from "lucide-react";
import { getDeadlineInfo } from "@/lib/deadline";
import { slugify } from "@/lib/locationLabel";
import { ShareButtons } from "@/components/ShareButtons";
import { SimilarJobs } from "@/components/SimilarJobs";
import { NewsletterSignup } from "@/components/NewsletterSignup";
import { EligibilityBadge, eligibilityOfJob, relativePosted, sourceLabel } from "@/components/JobRow";
import { jobCategory, jobCategoryLabel } from "@/lib/jobCategory";
import { renderDescriptionHtml } from "@/lib/sanitize";
import { CompanyLogo } from "@/components/CompanyLogo";
import type { Job } from "@/types/job";
import { JOB_GUIDE } from "@/data/pageContent";
import { ContentSections } from "@/components/ContentSections";
import { LockCta } from "@/pages/Pricing";
import { FoundersContacts } from "@/components/FoundersContacts";
import { ResumeCheckCta } from "@/components/ResumeCheckCta";

function extractApplyUrl(description: string | null): string | null {
  if (!description) return null;
  const regex = /<a\s[^>]*href=["'](https?:\/\/[^"']+)["']/gi;
  let match;
  while ((match = regex.exec(description)) !== null) {
    const url = match[1];
    if (
      url.includes("yeshub.ng") || url.includes("chatgpt://") ||
      url.includes("facebook.com/sharer") || url.includes("twitter.com/intent") ||
      url.includes("linkedin.com/sharing") || url.includes("wa.me") ||
      url.includes("t.me/share")
    ) continue;
    return url;
  }
  return null;
}

/** Redirect component for legacy /job/id/:id URLs */
export const JobIdRedirect = () => {
  const { id } = useParams<{ id: string }>();
  const { data: job, isLoading } = useJob(id ?? "");
  if (isLoading) {
    return (
      <Layout>
        <div className="container max-w-[720px] space-y-4 py-8">
          <Skeleton className="h-6 w-32" /><Skeleton className="h-10 w-3/4" />
        </div>
      </Layout>
    );
  }
  if (!job) return <Navigate to="/" replace />;
  return <Navigate to={`/job/${job.slug || job.id}`} replace />;
};

function ApplyButton({ applyUrl, isEmailApply, onApply, className, locked }: {
  applyUrl: string | null; isEmailApply: boolean; onApply: () => void; className?: string; locked?: boolean;
}) {
  if (locked) return <LockCta what="apply link" className="w-full" />;
  if (!applyUrl) {
    return (
      <p className="rounded-lg border border-dashed border-border px-3 py-2.5 text-center text-[13px] text-muted-foreground">
        No application link was provided for this role.
      </p>
    );
  }
  return (
    <button type="button" onClick={onApply}
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-6 py-3 text-base font-bold text-accent-foreground transition-colors hover:bg-[#E06A14] ${className ?? ""}`}>
      {isEmailApply ? "Apply by email" : "Apply now"}
      {!isEmailApply && <ExternalLink className="h-4 w-4" aria-hidden="true" />}
    </button>
  );
}

function SafetyPanel({ job }: { job: Job }) {
  const report = `mailto:hello@eplicant.com?subject=${encodeURIComponent(`Report listing: ${job.title} at ${job.company}`)}&body=${encodeURIComponent(`Listing: https://eplicant.com/job/${job.slug || job.id}\n\nWhat looks wrong:\n`)}`;
  return (
    <section className="rounded-[10px] border border-border bg-orange-50/70 p-5" aria-label="Stay safe">
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />Stay safe
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">
        A real employer will never ask you to pay for equipment, training or an
        application. If a listing asks for money or moves you to chat apps to
        “interview”, report it and walk away.
      </p>
      <a href={report} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
        <Flag className="h-3.5 w-3.5" aria-hidden="true" />Report this listing
      </a>
    </section>
  );
}

const JobDetail = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: job, isLoading } = useJobBySlug(slug ?? "");
  const { data: primaryJob } = usePrimaryJob(job);
  const { data: similar } = useSimilarJobs(job);
  const { data: companyProfile } = useCompany(job ? slugify(job.company) : "", job ? (job.slug || job.id) : undefined);
  const descriptionRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const [showSticky, setShowSticky] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const el = headerRef.current;
      setShowSticky(!!el && el.getBoundingClientRect().bottom < 60);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [job]);

  const goBack = () => {
    const from = (location.state as { from?: string } | null)?.from;
    if (from) { navigate(from); return; }
    if (window.history.length > 1 && document.referrer &&
        new URL(document.referrer, window.location.origin).origin === window.location.origin) {
      navigate(-1);
    } else navigate("/");
  };

  if (isLoading) {
    return (
      <Layout>
        <div className="container space-y-4 py-8" aria-busy="true">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-36 w-full rounded-xl" />
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <Skeleton className="h-96 w-full" />
            <Skeleton className="hidden h-80 w-full lg:block" />
          </div>
        </div>
      </Layout>
    );
  }

  if (!job) {
    return (
      <Layout>
        <Seo title="Listing no longer available — Eplicant"
          description="This remote role has been closed or removed. Browse current openings on Eplicant."
          canonical={absoluteUrl(`/job/${slug ?? ""}`)} noindex statusCode={410} />
        <div className="container max-w-[720px] py-16 text-center">
          <h1 className="text-2xl font-bold text-ink">This role is no longer listed</h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] text-muted-foreground">
            It has closed or been removed from the employer's hiring system.
            Browse current openings instead — new roles are checked regularly.
          </p>
          <Button asChild className="mt-6 rounded-lg">
            <Link to="/"><ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />Back to jobs</Link>
          </Button>
          <div className="mt-10 text-left"><NewsletterSignup id="closed-newsletter" /></div>
        </div>
      </Layout>
    );
  }

  const jobPath = job.slug || job.id;
  const jobUrl = `https://eplicant.com/job/${jobPath}`;
  const posted = relativePosted(job.posted_at);
  const applyUrl =
    job.apply_url ||
    extractApplyUrl(job.clean_description || job.description) ||
    (job.url && /^(https?:|mailto:)/i.test(job.url) ? job.url : null);
  const displayDescription = job.clean_description || job.description;
  const isEmailApply = !!applyUrl && applyUrl.toLowerCase().startsWith("mailto:");
  const applyEmail = isEmailApply ? decodeURIComponent(applyUrl!.slice(7).split("?")[0]) : null;
  const shownSalary = displaySalary(job);
  const deadline = getDeadlineInfo(job.apply_before_date);
  const eligibility = eligibilityOfJob(job);
  const category = jobCategory(job);
  const categoryLabel = jobCategoryLabel(job);
  const variantLocations = [...new Set(
    (job.apply_variants ?? []).map((v) => v.location).filter(Boolean) as string[]
  )];
  const variantLinks = (job.apply_variants ?? []).filter((v) => v.url);
  const source = sourceLabel(job.source);
  const closed = jobIsClosed(job);
  const closedAt = jobClosedAt(job);

  const handleApply = () => {
    if (isEmailApply) window.location.href = applyUrl!;
    else if (applyUrl) window.open(applyUrl, "_blank", "noopener,noreferrer");
    else descriptionRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const canonicalUrl = absoluteUrl(buildJobPath(closed ? job : (primaryJob ?? job)));
  const jobJsonLd = closed ? null : jobPostingJsonLd(job, { descriptionHtml: renderDescriptionHtml(displayDescription, { stripLinks: !!job.members_only }) });

  const glance: { label: string; value: React.ReactNode }[] = [
    ...(closed ? [{ label: "Status", value: `Closed${closedAt ? ` (${String(closedAt).slice(0, 10)})` : ""}` }] : []),
    { label: "Eligibility", value: <EligibilityBadge job={job} /> },
    ...(variantLocations.length > 1
      ? [{ label: "Hiring in", value: variantLocations.join(", ") }]
      : []),
    { label: "Employment type", value: job.job_type || "Not stated" },
    ...(categoryLabel ? [{ label: "Category", value: category ? <Link to={`/remote-jobs/${category.slug}`} className="text-primary hover:underline">{categoryLabel}</Link> : categoryLabel }] : []),
    { label: "Salary", value: shownSalary
      ? <span className="tabular-nums">{shownSalary} <span className="text-muted-foreground">(stated by employer)</span></span>
      : "Not stated" },
    ...(posted && job.posted_at ? [{ label: "Added", value: (
      <time dateTime={job.posted_at} title={new Date(job.posted_at).toLocaleString()}>{posted}</time>
    ) }] : []),
    ...(source ? [{ label: "Source", value: source.replace(/^via /, "") }] : []),
    ...(!closed && deadline ? [{ label: "Deadline", value: (
      <span className={deadline.urgent ? "font-semibold text-orange-700" : undefined}>{deadline.label}</span>
    ) }] : []),
  ];

  // Key takeaways: same evidence list the SSR job page renders for
  // crawlers/AI — what is known and what is not, no pricing.
  const day = (v: string | null | undefined) =>
    v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
  const postedDay = day(job.posted_at);
  const checkedDay = day(job.updated_at);
  const takeaways: { label: string; value: React.ReactNode }[] = [
    { label: "Status", value: closed
      ? `Closed — not accepting applications${closedAt ? ` (closed ${String(closedAt).slice(0, 10)})` : ""}. This page is kept for reference only; do not apply to this role.`
      : "Live listing on Eplicant at last check." },
    { label: "Company", value: job.company },
    { label: "Eligibility (who can apply)", value: eligibility.kind === "unstated"
      ? "Remote · eligibility not stated by the employer. Do not assume this role is open worldwide; confirm on the employer's application page."
      : `${eligibility.label} — as stated by the employer. Confirm on the employer's application page before applying.` },
    { label: "Category", value: category ? <Link to={`/remote-jobs/${category.slug}`} className="font-medium text-primary hover:underline">{categoryLabel}</Link> : categoryLabel || "Not stated by employer" },
    { label: "Job type", value: job.job_type || job.employment_type || "Not stated by employer" },
    { label: "Salary", value: shownSalary
      ? `${shownSalary} (stated by employer)`
      : "Not stated by employer — no salary figure is published for this role." },
    { label: "Posted", value: postedDay
      ? <time dateTime={postedDay}>{postedDay}</time>
      : "Date not stated in the employer's listing." },
    { label: "Last checked by Eplicant", value: checkedDay
      ? <time dateTime={checkedDay}>{checkedDay}</time>
      : "No check date recorded for this listing; Eplicant rechecks employer feeds and removes roles that disappear." },
    ...(closed ? [] : [{ label: "Apply before", value: job.apply_before_date
      ? `${String(job.apply_before_date).slice(0, 10)} (deadline stated by employer)`
      : "No deadline stated by employer." }]),
    { label: "How to apply", value: closed
      ? "Applications are closed — there is no apply link for this role. See the similar live jobs on this page instead."
      : job.members_only
        ? "Apply directly with the employer — Eplicant does not collect your application. Members unlock the direct apply link to the employer's hiring system."
        : job.free_for_all
          ? "Apply directly with the employer via the apply link on this page — Eplicant does not collect your application. This job is featured by the employer, so the apply link is free for everyone."
          : applyUrl
            ? "Apply directly with the employer via the apply link on this page — Eplicant does not collect your application."
            : "No application link was provided for this role." },
  ];

  return (
    <Layout>
      <Seo title={jobTitleTag(job)} description={jobMetaDescription(job)}
        canonical={canonicalUrl} image={job.company_logo || undefined}
        noindex={closed || !jobIsIndexable(job)} jsonLd={jobJsonLd ? [jobJsonLd] : []} />
      <div className="container py-6 md:py-10">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] text-muted-foreground">
          <button type="button" onClick={goBack}
            className="inline-flex min-h-11 items-center gap-1 pr-1 font-medium text-primary hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Back
          </button>
          <span aria-hidden="true">·</span>
          <Link to="/" className="inline-flex min-h-11 items-center hover:text-primary">Home</Link>
          {categoryLabel && (<><span className="mx-0.5">/</span>{category ? <Link to={`/remote-jobs/${category.slug}`} className="inline-flex min-h-11 items-center hover:text-primary">{categoryLabel}</Link> : <span>{categoryLabel}</span>}</>)}
          <span className="mx-0.5">/</span>
          <Link to={`/companies/${slugify(job.company)}`} className="inline-flex min-h-11 items-center break-all hover:text-primary">{job.company}</Link>
        </nav>

        {closed && (
          <div role="status" className="mt-4 rounded-xl border-2 border-amber-600 bg-amber-50 p-5">
            <p className="text-base font-bold text-ink">
              <span className="mr-2 rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">Closed</span>
              This role is not accepting applications.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              It was removed from Eplicant's live job lists{closedAt ? ` on ${String(closedAt).slice(0, 10)}` : ""} and
              this page is kept for reference only.{" "}
              <a href="#similar-live-jobs" className="font-semibold text-primary underline underline-offset-2">See similar live remote jobs</a>{" "}
              or <Link to="/" className="font-semibold text-primary underline underline-offset-2">browse all live remote jobs</Link>.
            </p>
          </div>
        )}

        {/* Resume check first: above the header/apply button and description */}
        {!closed && (
        <div className="mt-4">
          <ResumeCheckCta jobSlug={job.slug || job.id} locked={job.members_only} freeForAll={job.free_for_all}
            jobTitle={job.title} company={job.company}
            jobDescription={displayDescription || ""} />
        </div>
        )}

        {/* Header card */}
        <header ref={headerRef} className="mt-4 rounded-xl border border-border bg-card p-5 sm:p-6">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-5 sm:gap-x-5 lg:grid-cols-[auto_minmax(0,1fr)_280px]">
            <CompanyLogo company={job.company} logo={job.company_logo}
              className="h-11 w-11 shrink-0 rounded-[10px] border border-border bg-white object-contain p-1.5 sm:h-14 sm:w-14" size={56} />
            <div className="min-w-0">
              <h1 className="text-balance break-words text-[clamp(1.5rem,2.6vw,2.125rem)] font-bold leading-[1.15] text-ink">
                {closed ? `Closed: ${job.title}` : job.title}
              </h1>
              <p className="mt-2 text-[1.0625rem] text-ink-2">
                <Link to={`/companies/${slugify(job.company)}`} className="font-semibold text-primary hover:underline">
                  {job.company}
                </Link>
                {closed ? " — this role has closed" : job.is_remote && " is hiring remotely"}
              </p>
              <div className="mt-3.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                {closed && (
                  <span className="rounded-full bg-amber-600 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-white">Closed</span>
                )}
                <EligibilityBadge job={job} />
                {job.job_type && <span className="chip">{job.job_type}</span>}
                {categoryLabel && <span className="chip">{categoryLabel}</span>}
                {shownSalary && <span className="chip tabular-nums">{shownSalary}</span>}
                {posted && job.posted_at && (
                  <time dateTime={job.posted_at} title={new Date(job.posted_at).toLocaleString()}>
                    Added {posted}
                  </time>
                )}
                {source && <span className="font-mono text-[11px]">{source}</span>}
                {!closed && (
                <span
                  title="We regularly check employers' hiring feeds and remove roles that disappear."
                  className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />Source checked
                </span>
                )}
              </div>
            </div>
            <div className="col-span-2 min-w-0 lg:col-span-1">
              {closed ? (
                <div>
                  <button type="button" disabled aria-disabled="true"
                    className="w-full cursor-not-allowed rounded-lg bg-muted px-6 py-3 text-base font-bold text-muted-foreground">
                    Applications closed
                  </button>
                  <a href="#similar-live-jobs"
                    className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-accent px-6 py-3 text-base font-bold text-accent-foreground transition-colors hover:bg-[#E06A14]">
                    See similar live jobs
                  </a>
                </div>
              ) : (
                <>
                  <ApplyButton locked={job.members_only} applyUrl={applyUrl} isEmailApply={isEmailApply} onApply={handleApply} className="w-full" />
                  <p className="mt-2 text-left text-xs leading-relaxed text-muted-foreground">
                    {job.members_only ? "Members get the apply link + founder & HR contacts where available (coming soon for more companies, rolling out in batches)" : job.free_for_all ? "Free to apply — the employer paid to feature this job, so the apply link, contacts and resume check are free for everyone." : isEmailApply && applyEmail
                      ? <>Send your application to <a href={applyUrl!} className="font-medium text-primary underline underline-offset-2">{applyEmail}</a></>
                      : "Apply on the employer's site"}
                  </p>

                  {deadline && (
                    <p className={`mt-1 text-left text-xs ${deadline.urgent ? "font-semibold text-orange-700" : "text-muted-foreground"}`}>
                      {deadline.label}
                    </p>
                  )}
                  {variantLocations.length > 1 && (
                    <div className="mt-3 text-left text-xs text-muted-foreground">
                      <p>Hiring in: {variantLocations.join(", ")}</p>
                      {variantLinks.length > 1 && (
                        <ul className="mt-1.5 space-y-1">
                          {variantLinks.map((v) => (
                            <li key={`${v.location}-${v.url}`}>
                              <a href={v.url!} target="_blank" rel="noopener noreferrer"
                                className="font-medium text-primary underline underline-offset-2">
                                Apply — {v.location || "employer site"}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </header>

        <section className="mt-6 rounded-xl border border-border bg-card p-5" aria-label="Key takeaways">
          <h2 className="text-base font-semibold text-ink">Key takeaways</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-2">
            {takeaways.map((t) => (
              <li key={t.label}><strong className="text-ink">{t.label}:</strong> {t.value}</li>
            ))}
          </ul>
        </section>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,720px)_320px] lg:justify-between">
          <div className="min-w-0">
            <section className="mb-8 rounded-xl border border-border bg-card p-5" aria-label="Eplicant check">
              <h2 className="text-base font-semibold text-ink">Eplicant check</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">
                {closed && "Eplicant marked this role closed when it disappeared from the employer's hiring system or its deadline passed; it is excluded from live lists, counts and the sitemap, and applications are disabled. "}
                Eplicant added the eligibility label ({eligibility.label}), freshness check and
                salary/deadline status on this page. The job description below is provided by{" "}
                {job.company} through its hiring system; Eplicant has not rewritten it.
                Salary: {shownSalary ? `${shownSalary} (stated by employer)` : "not stated by employer"}.
                {job.updated_at ? ` Listing last checked by Eplicant: ${String(job.updated_at).slice(0, 10)}.` : " Eplicant regularly rechecks employer feeds and removes roles that disappear."}{" "}
                {closed
                  ? "Do not apply to this closed role; use the similar live jobs below instead."
                  : "Always confirm eligibility and role details on the employer's application page."}
              </p>
            </section>
            {displayDescription && (
              <>
              <h2 className="mb-3 text-lg font-semibold text-ink">Employer job description{closed ? " (archived)" : ""}</h2>
              <div ref={descriptionRef}
                className="prose prose-sm max-w-none break-words text-[0.9375rem] leading-relaxed text-ink-2 [overflow-wrap:anywhere]
                  prose-headings:text-ink prose-a:font-medium prose-a:text-primary prose-a:underline-offset-2
                  prose-strong:text-ink prose-li:marker:text-muted-foreground prose-ul:list-disc prose-ol:list-decimal prose-li:my-1 prose-h2:mt-7 prose-h3:mt-6 prose-p:my-3"
                dangerouslySetInnerHTML={{ __html: renderDescriptionHtml(displayDescription, { stripLinks: !!job.members_only }) }} />
              </>
            )}
            {(job.skills?.length || job.tags?.length) ? (
              <div className="mt-8 flex flex-wrap gap-1.5">
                {[...(job.skills ?? []), ...(job.tags ?? [])].slice(0, 16).map((t) => (
                  <span key={t} className="chip">{t}</span>
                ))}
              </div>
            ) : null}
            {!closed && <div className="mt-8 lg:hidden"><FoundersContacts company={companyProfile} name={job.company} compact /></div>}
            {!closed && (
            <ContentSections
              sections={JOB_GUIDE}
              vars={{ title: job.title, company: job.company, location: eligibility.label }}
              className="mt-10"
            />
            )}
            <div className="mt-8 border-t border-border pt-5">
              <ShareButtons title={job.title} company={job.company} jobUrl={jobUrl}
                location={job.location} jobType={job.job_type} salary={shownSalary}
                cleanDescription={job.clean_description} />
            </div>
            <div className="mt-8 lg:hidden"><SafetyPanel job={job} /></div>
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              <section className="rounded-[10px] border border-border bg-card p-5" aria-label="At a glance">
                <h2 className="text-base font-semibold text-ink">At a glance</h2>
                <dl className="mt-3 space-y-3 text-sm">
                  {glance.map((row) => (
                    <div key={row.label} className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-muted-foreground">{row.label}</dt>
                      <dd className="text-right font-medium text-ink">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 border-t border-border pt-3 text-[13px] leading-relaxed text-muted-foreground">
                  {eligibility.kind === "worldwide"
                    ? "Worldwide — as stated by the employer. "
                    : ""}
                  Eligibility is taken from the employer's own listing. Always confirm
                  on the application page before you apply.
                </p>
                {!closed && (
                  <ApplyButton locked={job.members_only} applyUrl={applyUrl} isEmailApply={isEmailApply} onApply={handleApply} className="mt-4 w-full" />
                )}
              </section>
              {!closed && <FoundersContacts company={companyProfile} name={job.company} compact />}
              <SafetyPanel job={job} />
            </div>
          </aside>
        </div>

        {similar && similar.length > 0
          ? <div id="similar-live-jobs"><SimilarJobs job={job} /></div>
          : <div className="mt-12"><NewsletterSignup id="job-newsletter" /></div>}
      </div>

      {/* Mobile sticky apply bar */}
      {!closed && (applyUrl || job.members_only) && showSticky && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 px-4 py-3 backdrop-blur [padding-bottom:max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{job.title}</p>
            <ApplyButton locked={job.members_only} applyUrl={applyUrl} isEmailApply={isEmailApply} onApply={handleApply} className="min-h-11 shrink-0 px-5 py-2.5" />
          </div>
        </div>
      )}
    </Layout>
  );
};

export default JobDetail;
