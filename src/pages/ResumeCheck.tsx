import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  CheckCircle2, FileUp, Loader2, Lock, ShieldCheck, Sparkles, XCircle,
} from "lucide-react";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { buildMeta } from "@/lib/seo";
import { useMe } from "@/hooks/useMembership";
import { api } from "@/lib/api";
import { readResumeFile } from "@/lib/resumeFile";

interface Allowance { unlimited: boolean; limit: number | null; used: number; remaining: number | null }
interface Result { allowance?: Allowance;
  source: "ai" | "heuristic"; score: number; verdict: string; summary: string;
  matched_keywords: string[]; missing_keywords: string[];
  strengths: string[]; gaps: string[]; fixes: string[];
  bullet_rewrites: { before: string; after: string; why: string }[];
}
interface JobHit { slug: string; title: string; company: string; description?: string; clean_description?: string; free_for_all?: boolean }

const strip = (s = "") => s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

export default function ResumeCheck() {
  const { data: me, isLoading } = useMe();
  const [params] = useSearchParams();
  const [resume, setResume] = useState("");
  const [jd, setJd] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<JobHit[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  // Paid $25 featured job: check against it is free for everyone.
  const [freeJobSlug, setFreeJobSlug] = useState("");
  const [featuredFree, setFeaturedFree] = useState(false);
  const [allowance, setAllowance] = useState<Allowance | null>(null);
  useEffect(() => {
    if (!me) return;
    api<Allowance>("/api/resume-check/allowance").then(setAllowance).catch(() => {});
  }, [me]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Deep link from a job page: /resume-check?job=<slug>
  useEffect(() => {
    const slug = params.get("job");
    if (!slug) return;
    api<JobHit>(`/api/jobs/${encodeURIComponent(slug)}`)
      .then((j) => {
        setJobTitle(`${j.title} at ${j.company}`);
        setJd(strip(j.clean_description || j.description || ""));
        setFreeJobSlug(slug); setFeaturedFree(!!j.free_for_all);
      })
      .catch(() => {});
  }, [params]);

  const searchJobs = async () => {
    if (query.trim().length < 2) return;
    try {
      const d = await api<{ jobs: JobHit[] }>(
        `/api/jobs?search=${encodeURIComponent(query.trim())}&pageSize=8&count=0`,
      );
      setHits(d.jobs || []);
    } catch { setHits([]); }
  };

  const pickJob = async (hit: JobHit) => {
    setJobTitle(`${hit.title} at ${hit.company}`);
    setHits([]);
    try {
      const j = await api<JobHit>(`/api/jobs/${encodeURIComponent(hit.slug)}`);
      setJd(strip(j.clean_description || j.description || ""));
      setFreeJobSlug(hit.slug); setFeaturedFree(!!j.free_for_all);
    } catch {
      setJd(strip(hit.clean_description || hit.description || ""));
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    try {
      setResume(await readResumeFile(f));
      setFileName(f.name);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read that file.");
    }
  };

  const run = async () => {
    setBusy(true); setError(""); setResult(null);
    try {
      const r = await api<Result>("/api/resume-check", {
        method: "POST",
        body: JSON.stringify({ resume, job_description: jd, job_title: jobTitle, job_slug: freeJobSlug || undefined }),
      });
      setResult(r);
      if (r.allowance) setAllowance(r.allowance);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Check failed — try again.");
    } finally { setBusy(false); }
  };

  const meta = buildMeta({
    title: "AI Resume Check — 5 Free, Unlimited for Members",
    description: "Check your resume against any job description with AI: match score, missing keywords, gaps and rewritten bullets. 2 free checks with a free account; then a one-time $6 pass gives unlimited checks for 30 days.",
    path: "/resume-check",
  });

  return (
    <Layout>
      <Seo {...meta} />
      <section className="bg-background text-foreground">
        <div className="container py-12 md:py-16">
          <p className="font-mono text-xs uppercase tracking-[0.25em] text-[#F17821]">Member tool</p>
          <h1 className="mt-3 max-w-3xl text-[clamp(2rem,4vw,3rem)] font-extrabold leading-[1.05] tracking-tight">
            AI resume checks — 2 free
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
            Score your resume against any job description — a live Eplicant listing or one you
            paste — and get missing keywords, gaps, fixes and rewritten bullets. Run it as many
            times as you like while you're a member.
          </p>
          <p className="mt-3 flex max-w-2xl items-start gap-2 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />
            Private by default: your resume is processed for the check only and is not stored on
            Eplicant. It is sent to our AI provider to generate feedback.
          </p>

          {isLoading ? (
            <p className="mt-10 flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Checking your access…
            </p>
          ) : !me && !featuredFree ? (
            <div className="mt-10 max-w-xl rounded-3xl border border-border bg-muted/60 p-7">
              <Lock className="h-6 w-6 text-[#F17821]" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-bold">Free account: 5 resume checks</h2>
              <p className="mt-2 text-muted-foreground">
                Create a free account for 2 AI resume checks. Then a one-time $6 pass gives unlimited checks for 30 days
                alongside full job descriptions, apply links and founder & HR contacts where available (coming soon for more companies, rolling out in batches).
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/pricing" className="inline-flex min-h-11 items-center rounded-full bg-[#F17821] px-6 py-2.5 font-semibold text-white hover:bg-orange-600">
                  See pricing
                </Link>
                {!me && (
                  <Link to="/login" className="inline-flex min-h-11 items-center rounded-full border border-input px-6 py-2.5 font-semibold hover:border-primary/60">
                    Sign in
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-10 grid gap-6 lg:grid-cols-2">
              <div className="rounded-3xl border border-border bg-muted/60 p-6">
                <h2 className="font-bold">1. Your resume</h2>
                <input ref={fileRef} type="file" accept=".pdf,.txt,application/pdf,text/plain"
                  className="sr-only" aria-label="Upload resume PDF or text file"
                  onChange={(e) => onFile(e.target.files?.[0])} />
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-input bg-card px-5 py-2.5 text-sm font-semibold hover:border-primary/60">
                  <FileUp className="h-4 w-4" aria-hidden="true" />
                  {fileName ? `Uploaded: ${fileName}` : "Upload PDF or .txt"}
                </button>
                <p className="mt-3 text-xs text-muted-foreground">Upload only — PDF or .txt, not stored.</p>
              </div>

              <div className="rounded-3xl border border-border bg-muted/60 p-6">
                <h2 className="font-bold">2. The job</h2>
                {!me?.member && featuredFree ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    This featured job is free for everyone — the employer paid, so checking
                    your resume against it needs no membership.
                  </p>
                ) : (<>
                <label className="mt-4 block text-sm font-medium" htmlFor="job-search">
                  Pick a live Eplicant job
                </label>
                <div className="mt-2 flex gap-2">
                  <input id="job-search" value={query} onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && searchJobs()}
                    placeholder="Search title or company"
                    className="min-h-11 flex-1 rounded-full border border-input bg-card px-4 text-base" />
                  <button type="button" onClick={searchJobs}
                    className="min-h-11 rounded-full border border-input bg-card px-5 text-sm font-semibold hover:border-primary/60">
                    Search
                  </button>
                </div>
                {hits.length > 0 && (
                  <ul className="mt-3 divide-y divide-border rounded-2xl border border-border bg-card">
                    {hits.map((h) => (
                      <li key={h.slug}>
                        <button type="button" onClick={() => pickJob(h)}
                          className="min-h-11 w-full px-4 py-2.5 text-left text-sm hover:bg-orange-50">
                          <span className="font-semibold">{h.title}</span> · {h.company}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {jobTitle && <p className="mt-3 text-sm font-medium text-orange-700">Checking against: {jobTitle}</p>}
                <label className="mt-5 block text-sm font-medium" htmlFor="jd-text">
                  …or paste any job description
                </label>
                <textarea id="jd-text" value={jd} onChange={(e) => setJd(e.target.value)}
                  rows={11} placeholder="Paste the job description here"
                  className="mt-2 w-full rounded-2xl border border-input bg-card p-4 text-base" />
                <p className="mt-2 text-xs text-muted-foreground">{jd.trim().length} characters</p>
                </>)}
              </div>

              <div className="lg:col-span-2">
                {error && <p role="alert" className="mb-4 rounded-2xl bg-destructive/10 px-4 py-3 text-sm text-destructive">{error}</p>}
                <button type="button" onClick={run} disabled={busy}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#F17821] px-8 py-3 font-semibold text-white hover:bg-orange-600 disabled:opacity-60">
                  {busy
                    ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Checking…</>
                    : <><Sparkles className="h-5 w-5" aria-hidden="true" /> Check my resume</>}
                </button>
                <span className="ml-3 text-sm text-muted-foreground">
                  {me?.member ? "Unlimited — edit and re-run as often as you like."
                    : allowance ? `${allowance.remaining} of ${allowance.limit} free checks left — after that, a one-time $6 pass gives unlimited checks for 30 days.`
                    : "Free accounts get 2 checks — then a one-time $6 pass gives unlimited checks for 30 days."}
                </span>
              </div>

              {result && (
                <div className="rounded-3xl border border-border bg-card p-6 lg:col-span-2" aria-live="polite">
                  <div className="flex flex-wrap items-center gap-5">
                    <div className={`grid h-24 w-24 place-items-center rounded-full text-3xl font-extrabold ${
                      result.score >= 75 ? "bg-green-50 text-green-700"
                      : result.score >= 55 ? "bg-orange-50 text-orange-700"
                      : "bg-destructive/10 text-destructive"}`}>
                      {result.score}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-2xl font-bold">{result.verdict || "Your result"}</h2>
                      <p className="mt-1 text-muted-foreground">{result.summary}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {result.source === "ai" ? "AI feedback" : "Keyword analysis"} · not stored
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-6 md:grid-cols-2">
                    <div>
                      <h3 className="font-bold">Keywords in your resume</h3>
                      <p className="mt-2 flex flex-wrap gap-1.5">
                        {result.matched_keywords.length
                          ? result.matched_keywords.map((k) => (
                            <span key={k} className="rounded-full bg-green-50 px-2.5 py-1 text-xs font-medium text-green-700">{k}</span>))
                          : <span className="text-sm text-muted-foreground">None yet.</span>}
                      </p>
                      <h3 className="mt-5 font-bold">Keywords missing from your resume</h3>
                      <p className="mt-2 flex flex-wrap gap-1.5">
                        {result.missing_keywords.length
                          ? result.missing_keywords.map((k) => (
                            <span key={k} className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive">{k}</span>))
                          : <span className="text-sm text-muted-foreground">None — great coverage.</span>}
                      </p>
                    </div>
                    <div>
                      {!!result.strengths.length && <>
                        <h3 className="font-bold">Your strengths</h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
                          {result.strengths.map((s) => (
                            <li key={s} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />{s}</li>))}
                        </ul>
                      </>}
                      {!!result.gaps.length && <>
                        <h3 className="mt-5 font-bold">Where you can improve</h3>
                        <ul className="mt-2 space-y-1.5 text-sm text-ink-2">
                          {result.gaps.map((s) => (
                            <li key={s} className="flex gap-2"><XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />{s}</li>))}
                        </ul>
                      </>}
                    </div>
                  </div>

                  {!!result.fixes.length && <>
                    <h3 className="mt-6 font-bold">Fix these first</h3>
                    <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-ink-2">
                      {result.fixes.map((s) => <li key={s}>{s}</li>)}
                    </ol>
                  </>}

                  {!!result.bullet_rewrites.length && <>
                    <h3 className="mt-6 font-bold">Rewritten bullets</h3>
                    <div className="mt-3 space-y-3">
                      {result.bullet_rewrites.map((b, i) => (
                        <div key={i} className="rounded-2xl bg-muted/60 p-4 text-sm">
                          {b.before && <p className="text-muted-foreground line-through">{b.before}</p>}
                          <p className="mt-1 font-medium text-ink">{b.after}</p>
                          {b.why && <p className="mt-1 text-muted-foreground">{b.why}</p>}
                        </div>
                      ))}
                    </div>
                  </>}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </Layout>
  );
}
