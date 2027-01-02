import { Bookmark, BookmarkCheck, Check, EyeOff, Building2 } from "lucide-react";
import type { Job } from "@/types/job";
import { cn } from "@/lib/utils";
import {
  hideCompany, hideJob, jobKey, setStage, updateLocalJobs, useLocalJobs,
} from "@/lib/localJobs";

/**
 * Save / mark-applied / hide controls. Local-only (localStorage):
 * no account, no server call, no D1 cost. Rendered OUTSIDE the job
 * link so buttons never nest inside an anchor.
 */
export function JobActions({ job, className }: { job: Job; className?: string }) {
  const state = useLocalJobs();
  const tracked = state.tracked[jobKey(job)];
  const saved = !!tracked;
  const applied = tracked?.stage === "Applied";

  const btn = (active: boolean) =>
    cn(
      "inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-medium transition-colors",
      active
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-ink",
    );

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)} aria-label={`Actions for ${job.title}`}>
      <button
        type="button"
        aria-pressed={saved}
        title={saved ? `In your tracker (${tracked.stage}) — tap to remove` : "Save to your tracker (this browser only)"}
        className={btn(saved)}
        onClick={() => updateLocalJobs((s) => setStage(s, job, saved ? null : "Saved"))}
      >
        {saved ? <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />}
        {saved ? tracked.stage : "Save"}
      </button>
      <button
        type="button"
        aria-pressed={applied}
        title={applied ? "Marked as applied — tap to move back to Saved" : "Mark as applied"}
        className={btn(applied)}
        onClick={() => updateLocalJobs((s) => setStage(s, job, applied ? "Saved" : "Applied"))}
      >
        <Check className="h-3.5 w-3.5" aria-hidden="true" />
        Applied
      </button>
      <button
        type="button"
        title="Hide this job on this browser"
        className={btn(false)}
        onClick={() => updateLocalJobs((s) => hideJob(s, job))}
      >
        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
        Hide
      </button>
      <button
        type="button"
        title={`Hide all ${job.company} jobs on this browser`}
        className={btn(false)}
        onClick={() => updateLocalJobs((s) => hideCompany(s, job))}
      >
        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
        Hide company
      </button>
    </div>
  );
}

/** Compact strip shown in place of a hidden job, with one-tap undo. */
export function HiddenJobStrip({ job, onUndo }: { job: Job; onUndo: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-muted/40 px-4 py-2.5 text-[13px] text-muted-foreground sm:px-5">
      <span className="min-w-0 truncate">
        Hidden: {job.title} · {job.company}
      </span>
      <button type="button" onClick={onUndo} className="font-medium text-primary underline-offset-2 hover:underline">
        Undo
      </button>
    </div>
  );
}
