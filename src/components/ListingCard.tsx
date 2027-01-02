import { Link, useLocation } from "react-router-dom";
import { Building2, MapPin, Clock, AlarmClock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { Job } from "@/types/job";
import { getDeadlineInfo } from "@/lib/deadline";
import { formatLocation } from "@/lib/locationLabel";
import { cn } from "@/lib/utils";
import { stripSourceAttribution } from "@/lib/sanitize";
import { CompanyLogo } from "@/components/CompanyLogo";
import { displaySalary, jobEligibilityLabel } from "@/lib/seo";
import { jobCategoryLabel } from "@/lib/jobCategory";
import { humanizeJobType } from "@/lib/jobType";
import { JobActions, HiddenJobStrip } from "@/components/JobActions";
import { FreshnessBadge } from "@/components/JobRow";
import { freshnessLabel, isHidden, unhideJob, updateLocalJobs, useLocalJobs } from "@/lib/localJobs";


/** Strip markup and residual promo boilerplate from preview text. */
export function previewText(job: Job, length = 170): string {
  const text = stripSourceAttribution(job.clean_description || job.description || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replace(
      /(?:For more opportunities|Disclaimer:|JOIN|Follow us on|Facebook|Instagram|Twitter|LinkedIn|WhatsApp|Telegram|Source:|Posted by).*/gi,
      ""
    )
    .trim();
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  return `${cut.slice(0, Math.max(0, cut.lastIndexOf(" ")))}…`;
}


interface ListingCardProps {
  job: Job;
  /** "card" = grid tile; "row" = dense list row. */
  variant?: "card" | "row";
}

export function ListingCard({ job, variant = "card" }: ListingCardProps) {
  const routerLocation = useLocation();
  const from = `${routerLocation.pathname}${routerLocation.search}`;

  const timeAgo = job.posted_at
    ? formatDistanceToNow(new Date(job.posted_at), { addSuffix: true })
    : "Recently";
  const deadline = getDeadlineInfo(job.apply_before_date);
  const place = jobEligibilityLabel(job) || formatLocation(job.location);
  const category = jobCategoryLabel(job);
  const salary = displaySalary(job);
  const to = `/job/${job.slug || job.id}`;
  const local = useLocalJobs();
  if (isHidden(job, local))
    return <article><HiddenJobStrip job={job} onUndo={() => updateLocalJobs((st) => unhideJob(st, job))} /></article>;

  const logo = (
    <CompanyLogo
      company={job.company}
      logo={job.company_logo}
      className="h-10 w-10 rounded-sm border border-rule bg-background"
    />
  );

  if (variant === "row") {
    return (
      <article>
        <Link
          to={to}
          state={{ from }}
          className="group flex items-center gap-4 border-b border-rule py-4 transition-colors hover:bg-card"
        >
          {logo}
          <div className="min-w-0 flex-1">
            <h3 className="break-words font-display text-lg leading-snug group-hover:text-primary">
              {job.title}
            </h3>
            <p className="break-words text-sm text-muted-foreground">
              {job.company}
              {place && <span> · Remote · {place}</span>}{category && <span> · {category}</span>}{salary && <span> · {salary}</span>}
            </p>
          </div>
          <div className="hidden shrink-0 items-center gap-4 text-xs text-muted-foreground sm:flex">
            {deadline?.urgent && (
              <span className="flex items-center gap-1 text-accent">
                <AlarmClock className="h-3 w-3" aria-hidden="true" />
                {deadline.label}
              </span>
            )}
            {job.is_remote && <span>Remote</span>}
            <FreshnessBadge lastSeenAt={job.last_seen_at} />
            <span>{timeAgo}</span>
          </div>
        </Link>
        <JobActions job={job} className="pb-4 pl-14" />
      </article>
    );
  }

  return (
    <article className="flex h-full flex-col border border-rule bg-card">
      <Link
        to={to}
        state={{ from }}
        className={cn(
          "group flex flex-1 flex-col p-5 pb-3 transition-colors hover:border-primary/50",
          job.is_featured && "border-l-2 border-l-primary"
        )}
      >
        <div className="flex items-start gap-3">
          {logo}
          <div className="min-w-0 flex-1">
            <h3 className="break-words font-display text-xl leading-tight group-hover:text-primary">
              {job.title}
            </h3>
            <p className="mt-1 break-words text-sm text-muted-foreground">
              {job.company}
            </p>
          </div>
        </div>

        <dl className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          {place && (
            <div className="flex max-w-full items-center gap-1">
              <dt className="sr-only">Location</dt>
              <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
              <dd className="break-words">Remote · {place}</dd>
            </div>
          )}
          <div className="flex items-center gap-1">
            <dt className="sr-only">Posted</dt>
            <Clock className="h-3 w-3" aria-hidden="true" />
            <dd>{timeAgo}</dd>
          </div>
        </dl>

        {(job.is_remote || job.job_type || category || salary || deadline?.urgent) && (
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {deadline?.urgent && (
              <li className="border border-accent/40 px-2 py-0.5 text-[11px] uppercase tracking-wide text-accent">
                {deadline.label}
              </li>
            )}
            {job.is_remote && (
              <li className="border border-rule px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                Remote
              </li>
            )}
            {job.job_type && (
              <li className="border border-rule px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">
                {humanizeJobType(job.job_type)}
              </li>
            )}
            {category && <li className="border border-rule px-2 py-0.5 text-[11px] uppercase tracking-wide text-muted-foreground">{category}</li>}
            {salary && <li className="border border-rule px-2 py-0.5 text-[11px] font-semibold tracking-wide text-ink-2">{salary}</li>}
            {freshnessLabel(job.last_seen_at) && <li><FreshnessBadge lastSeenAt={job.last_seen_at} /></li>}
          </ul>
        )}

        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
          {previewText(job)}
        </p>
      </Link>
      <JobActions job={job} className="px-5 pb-5" />
    </article>
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="border border-rule bg-card p-5">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 shrink-0 animate-pulse rounded-sm bg-muted" />
        <div className="flex-1 space-y-2">
          <div className="h-5 w-3/4 animate-pulse rounded-sm bg-muted" />
          <div className="h-4 w-1/2 animate-pulse rounded-sm bg-muted" />
        </div>
      </div>
      <div className="mt-5 space-y-2">
        <div className="h-3 w-full animate-pulse rounded-sm bg-muted" />
        <div className="h-3 w-5/6 animate-pulse rounded-sm bg-muted" />
      </div>
    </div>
  );
}
