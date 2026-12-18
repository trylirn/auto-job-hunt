import { Link } from "react-router-dom";
import { FileSearch, Lock } from "lucide-react";

/**
 * Prominent resume-check card at the top of job pages, above the
 * header/apply button and the description. Non-members see a locked
 * preview (blurred sample score/feedback) so the paid benefit is visible;
 * members go straight to the checker preloaded with this job.
 */
export function ResumeCheckCta({ jobSlug, locked }: { jobSlug: string; locked?: boolean }) {
  const href = `/resume-check?job=${encodeURIComponent(jobSlug)}`;
  return (
    <section aria-label="Check my resume against this job"
      className="rounded-[10px] border border-orange-200 bg-orange-50/60 p-5 lg:flex lg:items-center lg:gap-6">
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span className="rounded-2xl bg-white p-2.5 text-[#F17821] shadow-sm">
          <FileSearch className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="font-bold text-ink">Check my resume against this job</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Unlimited AI resume checks for members: match score, matched/missing
            keywords, gaps, priority fixes and rewritten bullets.
          </p>
        </div>
      </div>
      <div className="lg:w-80 lg:shrink-0">
        {locked ? (
          <>
            <div aria-hidden="true" className="mt-4 select-none rounded-lg bg-white p-3 blur-[3px] lg:mt-0">
              <p className="text-sm font-bold">Match score: 82/100</p>
              <p className="mt-1 text-xs">Missing keywords: stakeholder management, CRM…</p>
              <p className="mt-1 text-xs">Priority fix: quantify your onboarding results…</p>
            </div>
            <Link to="/pricing"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F17821] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600">
              <Lock className="h-4 w-4" aria-hidden="true" />
              Unlock unlimited resume checks — from $6
            </Link>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Also unlocks every apply link and founder and hiring manager contacts.
            </p>
          </>
        ) : (
          <Link to={href}
            className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F17821] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600 lg:mt-0">
            Check my resume against this job
          </Link>
        )}
      </div>
    </section>
  );
}
