import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2, FileSearch, Loader2, Lock, TrendingUp,
} from "lucide-react";
import { api } from "@/lib/api";
import { readResumeFile } from "@/lib/resumeFile";

interface Result {
  source: "ai" | "heuristic"; score: number; verdict: string; summary: string;
  matched_keywords: string[]; missing_keywords: string[];
  strengths: string[]; gaps: string[]; fixes: string[];
  bullet_rewrites: { before: string; after: string; why: string }[];
}

const strip = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/**
 * Compact resume-check card at the top of job pages. Members simply
 * upload a CV — no navigation, dropdown or paste box — the check runs
 * in the background and score, good areas and improvement areas appear
 * compactly here. Non-members see a locked preview — unless the
 * employer paid to feature this job (freeForAll), when the check is
 * free for everyone for the 30 featured days.
 */
export function ResumeCheckCta({ jobSlug, locked, freeForAll, jobTitle, company, jobDescription }: {
  jobSlug: string; locked?: boolean; freeForAll?: boolean;
  jobTitle?: string; company?: string; jobDescription?: string;
}) {
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const run = async (text: string) => {
    setBusy(true); setError(""); setResult(null);
    try {
      let jd = strip(jobDescription || "");
      let title = jobTitle && company ? `${jobTitle} at ${company}` : jobTitle || "";
      if (jd.length < 100) {
        const j = await api<{ title: string; company: string; description?: string; clean_description?: string }>(
          `/api/jobs/${encodeURIComponent(jobSlug)}`,
        );
        title = `${j.title} at ${j.company}`;
        jd = strip(j.clean_description || j.description || "");
      }
      setResult(await api<Result>("/api/resume-check", {
        method: "POST",
        body: JSON.stringify({ resume: text, job_description: jd, job_title: title, job_slug: jobSlug }),
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check failed — try again.");
    } finally { setBusy(false); }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    try {
      const text = await readResumeFile(f);
      setFileName(f.name);
      void run(text); // check straight away, in the background
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  return (
    <section aria-label="Check my resume against this job"
      className="rounded-[10px] border border-accent/40 bg-orange-50/60 p-4 sm:px-5 sm:py-4">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-6">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="shrink-0 rounded-xl bg-card p-2 text-[#F17821] shadow-sm">
            <FileSearch className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold text-ink">Check my resume against this job</h2>
            <p className="mt-0.5 max-w-xl text-sm text-muted-foreground">
              {freeForAll
                ? "Free for everyone on this featured job — no membership needed: match score, what looks good and what to improve."
                : "Unlimited AI resume checks for members, right here: match score, what looks good and what to improve."}
            </p>
            {locked && (
              <p aria-hidden="true" className="mt-2 select-none text-xs text-muted-foreground blur-[3px]">
                Match score: 82/100 · Good: stakeholder management, CRM… ·
                Improve: quantify your onboarding results…
              </p>
            )}
          </div>
        </div>
        <div className="min-w-0 md:w-72 md:shrink-0">
          {locked ? (
            <>
              <Link to="/pricing"
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F17821] px-5 py-2.5 text-center text-sm font-bold text-white transition hover:bg-orange-600">
                <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
                Unlock unlimited resume checks — from $6
              </Link>
              <p className="mt-2 text-left text-xs leading-relaxed text-muted-foreground">
                Also unlocks every apply link and founder & HR contacts where available (coming soon for more companies, rolling out in batches).
              </p>
            </>
          ) : (
            <>
              <input ref={fileRef} type="file" accept=".pdf,.txt,application/pdf,text/plain"
                className="sr-only" aria-label="Upload CV PDF or text file"
                onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
                className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F17821] px-5 py-2.5 text-center text-sm font-bold text-white transition hover:bg-orange-600 disabled:opacity-70">
                {busy
                  ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking your CV…</>
                  : "Check my resume against this job"}
              </button>
              <p className="mt-2 text-left text-xs text-muted-foreground">
                {fileName ? fileName : "Upload a PDF or .txt CV — runs here, not stored."}
              </p>
            </>
          )}
        </div>
      </div>

      {!locked && (error || result) && (
        <div className="mt-4 rounded-lg bg-card p-4">
          {error && <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
          {result && (
            <div className="mt-4 border-t border-border pt-4" aria-live="polite">
              <div className="flex items-center gap-3">
                <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-xl font-extrabold ${
                  result.score >= 75 ? "bg-green-50 text-green-700"
                  : result.score >= 55 ? "bg-orange-50 text-orange-700"
                  : "bg-destructive/10 text-destructive"}`}>
                  {result.score}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-ink">{result.verdict || "Your result"}</h3>
                  <p className="text-sm text-muted-foreground">{result.summary}</p>
                  <p className="text-xs text-muted-foreground">
                    {result.source === "ai" ? "AI feedback" : "Keyword analysis"} · not stored
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-green-700">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> What looks good for you
                  </h4>
                  {!!result.strengths.length && (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-ink-2">
                      {result.strengths.slice(0, 3).map((s) => <li key={s}>{s}</li>)}
                    </ul>
                  )}
                  {!!result.matched_keywords.length && (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {result.matched_keywords.slice(0, 8).map((k) => (
                        <span key={k} className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">{k}</span>
                      ))}
                    </p>
                  )}
                  {!result.strengths.length && !result.matched_keywords.length && (
                    <p className="mt-1.5 text-sm text-muted-foreground">You have no clear matched strengths yet.</p>
                  )}
                </div>
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-orange-700">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" /> Where you can improve
                  </h4>
                  {!!(result.gaps.length || result.fixes.length) && (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-ink-2">
                      {[...result.gaps, ...result.fixes].slice(0, 3).map((s) => <li key={s}>{s}</li>)}
                    </ul>
                  )}
                  {!!result.missing_keywords.length && (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {result.missing_keywords.slice(0, 8).map((k) => (
                        <span key={k} className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">{k}</span>
                      ))}
                    </p>
                  )}
                </div>
              </div>

            </div>
          )}
        </div>
      )}
    </section>
  );
}
