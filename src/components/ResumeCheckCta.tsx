import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2, ChevronDown, FileSearch, FileUp, Loader2, Lock, Sparkles, TrendingUp,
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
 * Compact resume-check card at the top of job pages. Members run the
 * check inline here — no navigation — and see score, good areas and
 * improvement areas in a small collapsible panel. Non-members see a
 * locked preview so the paid benefit is visible. The full checker at
 * /resume-check remains for direct use against any job description.
 */
export function ResumeCheckCta({ jobSlug, locked, jobTitle, company, jobDescription }: {
  jobSlug: string; locked?: boolean;
  jobTitle?: string; company?: string; jobDescription?: string;
}) {
  const [open, setOpen] = useState(false);
  const [resume, setResume] = useState("");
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
        body: JSON.stringify({ resume: text, job_description: jd, job_title: title }),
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
      setResume(text);
      setFileName(f.name);
      void run(text); // check straight away, in the background
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  return (
    <section aria-label="Check my resume against this job"
      className="rounded-[10px] border border-orange-200 bg-orange-50/60 p-4 sm:p-5">
      <div className="lg:flex lg:items-center lg:gap-6">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="rounded-2xl bg-white p-2.5 text-[#F17821] shadow-sm">
            <FileSearch className="h-6 w-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-bold text-ink">Check my resume against this job</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Unlimited AI resume checks for members, right here: match score,
              what looks good and what to improve.
            </p>
          </div>
        </div>
        <div className="lg:w-80 lg:shrink-0">
          {locked ? (
            <>
              <div aria-hidden="true" className="mt-4 select-none rounded-lg bg-white p-3 blur-[3px] lg:mt-0">
                <p className="text-sm font-bold">Match score: 82/100</p>
                <p className="mt-1 text-xs">Good: stakeholder management, CRM…</p>
                <p className="mt-1 text-xs">Improve: quantify your onboarding results…</p>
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
            <button type="button" aria-expanded={open} aria-controls="inline-resume-check"
              onClick={() => setOpen((v) => !v)}
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#F17821] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600 lg:mt-0">
              Check my resume against this job
              <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {!locked && open && (
        <div id="inline-resume-check" className="mt-4 rounded-lg bg-white p-4">
          <div className="flex flex-wrap items-center gap-3">
            <input ref={fileRef} type="file" accept=".pdf,.txt,application/pdf,text/plain"
              className="sr-only" aria-label="Upload resume PDF or text file"
              onChange={(e) => onFile(e.target.files?.[0])} />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:border-slate-500 disabled:opacity-60">
              <FileUp className="h-4 w-4" aria-hidden="true" />
              {fileName ? `Uploaded: ${fileName}` : "Upload PDF or .txt"}
            </button>
            <span className="text-xs text-slate-500">
              Runs here in the background. Not stored on Eplicant.
            </span>
          </div>
          <label className="mt-3 block text-sm font-medium" htmlFor="inline-resume-text">
            …or paste your resume
          </label>
          <textarea id="inline-resume-text" value={resume}
            onChange={(e) => setResume(e.target.value)}
            rows={4} placeholder="Paste your resume text here"
            className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white p-3 text-base" />
          {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
          <button type="button" onClick={() => run(resume)} disabled={busy || resume.trim().length < 200}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#F17821] px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60">
            {busy
              ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking…</>
              : <><Sparkles className="h-4 w-4" aria-hidden="true" /> {result ? "Re-check" : "Run check"}</>}
          </button>
          {resume.trim().length > 0 && resume.trim().length < 200 && (
            <span className="ml-3 text-xs text-slate-500">Add a fuller resume (200+ characters).</span>
          )}

          {result && (
            <div className="mt-4 border-t border-slate-100 pt-4" aria-live="polite">
              <div className="flex items-center gap-3">
                <div className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-xl font-extrabold ${
                  result.score >= 75 ? "bg-green-100 text-green-800"
                  : result.score >= 55 ? "bg-orange-100 text-orange-800"
                  : "bg-red-100 text-red-800"}`}>
                  {result.score}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-ink">{result.verdict || "Your result"}</h3>
                  <p className="text-sm text-slate-600">{result.summary}</p>
                  <p className="text-xs text-slate-400">
                    {result.source === "ai" ? "AI feedback" : "Keyword analysis"} · not stored
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-green-800">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Good areas
                  </h4>
                  {!!result.strengths.length && (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
                      {result.strengths.slice(0, 3).map((s) => <li key={s}>{s}</li>)}
                    </ul>
                  )}
                  {!!result.matched_keywords.length && (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {result.matched_keywords.slice(0, 8).map((k) => (
                        <span key={k} className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-800">{k}</span>
                      ))}
                    </p>
                  )}
                  {!result.strengths.length && !result.matched_keywords.length && (
                    <p className="mt-1.5 text-sm text-slate-500">No clear strengths matched yet.</p>
                  )}
                </div>
                <div>
                  <h4 className="flex items-center gap-1.5 text-sm font-bold text-orange-800">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" /> Improvement areas
                  </h4>
                  {!!(result.gaps.length || result.fixes.length) && (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
                      {[...result.gaps, ...result.fixes].slice(0, 3).map((s) => <li key={s}>{s}</li>)}
                    </ul>
                  )}
                  {!!result.missing_keywords.length && (
                    <p className="mt-2 flex flex-wrap gap-1.5">
                      {result.missing_keywords.slice(0, 8).map((k) => (
                        <span key={k} className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800">{k}</span>
                      ))}
                    </p>
                  )}
                </div>
              </div>

              {(result.strengths.length > 3 || result.gaps.length + result.fixes.length > 3
                || result.bullet_rewrites.length > 0) && (
                <details className="mt-3 text-sm">
                  <summary className="cursor-pointer font-semibold text-[#F17821]">
                    More detail{result.bullet_rewrites.length ? " and rewritten bullets" : ""}
                  </summary>
                  <div className="mt-2 space-y-2 text-slate-700">
                    {result.strengths.slice(3).map((s) => <p key={s}>✓ {s}</p>)}
                    {[...result.gaps, ...result.fixes].slice(3).map((s) => <p key={s}>• {s}</p>)}
                    {result.bullet_rewrites.map((b, i) => (
                      <div key={i} className="rounded-xl bg-slate-50 p-3">
                        {b.before && <p className="text-slate-500 line-through">{b.before}</p>}
                        <p className="mt-1 font-medium text-slate-900">{b.after}</p>
                        {b.why && <p className="mt-1 text-slate-500">{b.why}</p>}
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
