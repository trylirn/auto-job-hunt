import { Link, useLocation } from "react-router-dom";
import { Globe2, MapPin, BadgeCheck } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { Job } from "@/types/job";
import { CompanyLogo } from "@/components/CompanyLogo";
import { cn } from "@/lib/utils";
import { isWorldwideLocation } from "@/lib/locationMatch";
import { displaySalary, jobEligibilityLabel } from "@/lib/seo";
import { jobCategoryLabel } from "@/lib/jobCategory";
import { humanizeJobType } from "@/lib/jobType";
import { JobActions } from "@/components/JobActions";
import { freshnessLabel, isHidden, useLocalJobs } from "@/lib/localJobs";

export const isWorldwide = isWorldwideLocation;

export type Eligibility =
  | { kind: "worldwide"; label: string }
  | { kind: "restricted"; label: string }
  | { kind: "unstated"; label: string }
  | { kind: "onsite"; label: string };

export function eligibilityOfJob(job: Job): Eligibility {
  return eligibilityOf(jobEligibilityLabel(job) || job.location);
}

/** Eligibility is derived only from employer wording in location/description. */
export function eligibilityOf(loc: string | null | undefined): Eligibility {
  const raw = (loc ?? "").trim();
  if (/hybrid|on-?site|in-?office/i.test(raw)) return { kind: "onsite", label: raw };
  if (isWorldwide(raw)) return { kind: "worldwide", label: "Worldwide" };
  const cleaned = raw
    .replace(/^fully\s+remote\b/i, "")
    .replace(/^remote\b/i, "")
    .replace(/^[\s—–\-:,(]+/, "")
    .replace(/\)$/, "")
    .trim();
  if (!cleaned || /^remote$/i.test(cleaned))
    return { kind: "unstated", label: "Remote · eligibility not stated" };
  const parts = cleaned.split(/[,;/]|\band\b/i).map((s) => s.trim()).filter(Boolean);
  const place = parts.length >= 3 ? `${parts.length} locations` : cleaned;
  return { kind: "restricted", label: `Remote · ${place}` };
}

export function EligibilityBadge({ location, job, className }: { location?: string | null; job?: Job; className?: string }) {
  const e = job ? eligibilityOfJob(job) : eligibilityOf(location);
  return (
    <span
      title="Eligibility is taken from the employer's own listing. Always confirm on the application page before you apply."
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
        e.kind === "worldwide" && "bg-green-50 text-green-700",
        e.kind === "restricted" && "bg-amber-50 text-amber-700",
        e.kind === "unstated" && "bg-blue-50 text-muted-foreground",
        e.kind === "onsite" && "bg-destructive/10 text-destructive",
        className
      )}>
      {e.kind === "worldwide"
        ? <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
        : <MapPin className="h-3.5 w-3.5" aria-hidden="true" />}
      {e.label}
    </span>
  );
}

// ATS source (Greenhouse/Lever/etc.) stays internal — never shown in UI.
const SOURCE_LABELS: Record<string, string> = {
  user_submission: "Posted on Eplicant",
};
export const sourceLabel = (source: string | null | undefined) =>
  source ? SOURCE_LABELS[source.toLowerCase()] ?? null : null;

export function relativePosted(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return formatDistanceToNow(d, { addSuffix: true })
    .replace("about ", "").replace("less than a minute ago", "just now");
}

export function FreshnessBadge({ lastSeenAt }: { lastSeenAt?: string | null }) {
  const label = freshnessLabel(lastSeenAt);
  if (!label) return null;
  return (
    <span title="Last time this role was seen live on the employer's own hiring board."
      className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />{label}
    </span>
  );
}

/** Clean single-row job listing (design spec §6.2). Render inside .job-list. */
export function JobRow({ job, hideCategory = false }: { job: Job; hideCategory?: boolean }) {
  const routerLocation = useLocation();
  const from = `${routerLocation.pathname}${routerLocation.search}`;
  const added = relativePosted(job.created_at);
  const posted = relativePosted(job.posted_at);
  const showPosted = !!posted && !!job.posted_at && !!job.created_at &&
    Math.abs(new Date(job.created_at).getTime() - new Date(job.posted_at).getTime()) > 24 * 3600 * 1000;
  const isNew = !!job.created_at && Date.now() - new Date(job.created_at).getTime() < 24 * 3600 * 1000;
  const source = sourceLabel(job.source);
  const shownSalary = displaySalary(job);
  const local = useLocalJobs();
  // Hidden jobs/companies are removed from results entirely (manage in Tracker → Hidden).
  if (isHidden(job, local)) return null;

  return (
    <article className={cn("job-row group flex-col !items-stretch", job.is_featured && "job-row-featured")}>
      <Link to={`/job/${job.slug || job.id}`} state={{ from }}
        className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
        <CompanyLogo company={job.company} logo={job.company_logo}
          className="h-10 w-10 shrink-0 rounded-lg border border-border bg-white object-contain p-1 sm:h-11 sm:w-11" size={44} />
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[1.0625rem] leading-snug text-ink group-hover:text-primary">
            {job.title}
            {isNew && (
              <span className="ml-2 inline-flex items-center gap-1 align-middle text-xs font-bold text-orange-700">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />New
              </span>
            )}
            {job.is_featured && (
              <span className="ml-2 inline-block rounded-full border border-accent bg-card px-2 py-px align-middle text-[11px] font-bold uppercase tracking-wide text-orange-700">
                Featured
              </span>
            )}
          </h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-muted-foreground">
            <span className="break-words font-medium text-ink-2">{job.company}</span>
            <EligibilityBadge job={job} />
            <FreshnessBadge lastSeenAt={job.last_seen_at} />
            {job.job_type && <span>{humanizeJobType(job.job_type)}</span>}
            {shownSalary && <span className="font-medium tabular-nums text-ink-2">{shownSalary}</span>}
            {added && job.created_at && (
              <time dateTime={job.created_at} title={`Added to Eplicant ${new Date(job.created_at).toLocaleString()}`} className="sm:hidden">
                · Added {added}
              </time>
            )}
          </p>
          {!hideCategory && jobCategoryLabel(job) && (
            <p className="mt-1 hidden text-[13px] text-muted-foreground md:block">{jobCategoryLabel(job)}</p>
          )}
        </div>
        <div className="hidden shrink-0 flex-col items-end gap-0.5 self-center text-right sm:flex">
          {added && job.created_at && (
            <time dateTime={job.created_at} title={`Added to Eplicant ${new Date(job.created_at).toLocaleString()}`}
              className="whitespace-nowrap text-[13px] tabular-nums text-muted-foreground">Added {added}</time>
          )}
          {showPosted && job.posted_at && (
            <time dateTime={job.posted_at} title={`Posted by employer ${new Date(job.posted_at).toLocaleString()}`}
              className="whitespace-nowrap text-[11px] tabular-nums text-muted-foreground">Posted {posted}</time>
          )}
          {source && <span className="font-mono text-[11px] text-muted-foreground">{source}</span>}
        </div>
      </Link>
      <JobActions job={job} className="mt-2.5 pl-[3.375rem] sm:pl-14" />
    </article>
  );
}

export function JobRowSkeleton() {
  return (
    <div className="flex items-center gap-4 bg-card p-4 sm:px-5" aria-hidden="true">
      <div className="h-11 w-11 shrink-0 animate-pulse rounded-lg bg-muted" />
      <div className="flex-1 space-y-2">
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
        <div className="h-3.5 w-1/3 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
