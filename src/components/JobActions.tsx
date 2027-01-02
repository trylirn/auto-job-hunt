import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, BookmarkCheck, Check, Eye, EyeOff, Building2, X } from "lucide-react";
import type { Job } from "@/types/job";
import { cn } from "@/lib/utils";
import {
  hideCompany, hideJob, hiddenCount, isHidden, jobKey, setStage, unhideCompanyKey,
  unhideJob, unhideJobKey, updateLocalJobs, useLocalJobs, companyKey,
} from "@/lib/localJobs";

/* ---------- brief Undo toast after hiding (Isaac, 2027-01-02) ---------- */

interface HideToast { id: number; message: string; undo: () => void }
let toastListener: ((t: HideToast) => void) | null = null;

function showHideToast(message: string, undo: () => void) {
  toastListener?.({ id: Date.now(), message, undo });
}

/** Mount once (Layout). Hidden jobs vanish from results; this is the short-lived way back. */
export function HideToastHost() {
  const [toast, setToast] = useState<HideToast | null>(null);
  useEffect(() => {
    toastListener = setToast;
    return () => { toastListener = null; };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast((cur) => (cur?.id === toast.id ? null : cur)), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  if (!toast) return null;
  return (
    <div role="status"
      className="fixed inset-x-4 bottom-4 z-[70] mx-auto flex max-w-md flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white shadow-xl sm:inset-x-auto sm:right-6 sm:mx-0">
      <span className="min-w-0 flex-1 truncate">{toast.message}</span>
      <button type="button" onClick={() => { toast.undo(); setToast(null); }}
        className="min-h-9 shrink-0 font-semibold text-orange-300 underline-offset-2 hover:underline">
        Undo
      </button>
      <Link to="/tracker#hidden" onClick={() => setToast(null)}
        className="inline-flex min-h-9 shrink-0 items-center font-medium text-white/80 underline-offset-2 hover:underline">
        Manage
      </Link>
      <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * One-line notice above results when anything is hidden, so users can
 * always find hidden jobs/companies again (Tracker → Hidden).
 */
export function HiddenBanner({ hiddenOnPage = 0, className }: { hiddenOnPage?: number; className?: string }) {
  const state = useLocalJobs();
  const total = hiddenCount(state);
  if (total === 0) return null;
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground", className)}>
      <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {total} hidden — not shown in results
        {hiddenOnPage > 0 && <> ({hiddenOnPage} on this page)</>}
      </span>
      <Link to="/tracker#hidden" className="font-medium text-primary underline-offset-2 hover:underline">
        Manage
      </Link>
    </p>
  );
}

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
  const hidden = isHidden(job, state);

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
      {hidden ? (
        <button
          type="button"
          title="Show this job in results again"
          className={btn(true)}
          onClick={() => updateLocalJobs((s) => unhideJob(s, job))}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Unhide
        </button>
      ) : (
        <>
          <button
            type="button"
            title="Hide this job on this browser — find it again in Tracker → Hidden"
            className={btn(false)}
            onClick={() => {
              updateLocalJobs((s) => hideJob(s, job));
              showHideToast(`Hidden: ${job.title}`, () =>
                updateLocalJobs((s) => unhideJobKey(s, jobKey(job))));
            }}
          >
            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
            Hide
          </button>
          <button
            type="button"
            title={`Hide all ${job.company} jobs on this browser — find them again in Tracker → Hidden`}
            className={btn(false)}
            onClick={() => {
              updateLocalJobs((s) => hideCompany(s, job));
              showHideToast(`Hidden all ${job.company} jobs`, () =>
                updateLocalJobs((s) => unhideCompanyKey(s, companyKey(job.company))));
            }}
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            Hide company
          </button>
        </>
      )}
    </div>
  );
}
