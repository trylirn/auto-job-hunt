import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Seo } from "@/components/Seo";
import { Button } from "@/components/ui/button";
import {
  STAGES, addBoardToTracker, boardPath, decodeBoard, hiddenCount, removeTracked,
  setNotes, setTrackedStage, unhideAll, unhideCompanyKey, unhideJobKey,
  updateLocalJobs, useLocalJobs, type Stage, type TrackedJob,
} from "@/lib/localJobs";

/**
 * Local job tracker + shareable boards. Everything lives in this
 * browser (localStorage); a board link encodes the jobs in the URL.
 * No account, no server storage, no D1 cost.
 */
export function Tracker() {
  const state = useLocalJobs();
  const [boardName, setBoardName] = useState("My remote job shortlist");
  const [copied, setCopied] = useState(false);
  const tracked = useMemo(
    () => Object.values(state.tracked).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [state.tracked],
  );
  const hiddenTotal = hiddenCount(state);
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === "#hidden")
      document.getElementById("hidden")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash, hiddenTotal]);

  const shareBoard = async () => {
    const path = boardPath({
      name: boardName.trim() || "My remote job shortlist",
      items: tracked.map(({ slug, title, company, location, salary }) => ({ slug, title, company, location, salary })),
    });
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copy your board link:", url);
    }
  };

  return (
    <Layout>
      <Seo title="Job tracker — Eplicant" description="Track saved and applied remote jobs on this browser. Free, no account." canonical="https://eplicant.com/tracker" noindex />
      <div className="container max-w-[860px] py-10 md:py-14">
        <h1 className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">Job tracker</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-muted-foreground">
          Saved on this browser only — no account needed. Use Save / Applied / Hide on any job,
          then move roles through the stages here and add your own notes.
          {hiddenTotal > 0 && <> You have {hiddenTotal} hidden {hiddenTotal === 1 ? "item" : "items"} — manage them in the <a href="#hidden" className="font-medium text-primary underline-offset-2 hover:underline">Hidden section</a> below.</>}
        </p>

        {tracked.length === 0 ? (
          <div className="mt-8 rounded-[10px] border border-border bg-card px-5 py-10 text-center">
            <h2 className="text-lg text-ink">Nothing tracked yet</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              Tap <strong>Save</strong> or <strong>Applied</strong> on any job and it will appear here.
            </p>
            <Button asChild className="mt-5 rounded-lg"><Link to="/">Browse remote jobs</Link></Button>
          </div>
        ) : (
          <>
            <section className="mt-8 rounded-[10px] border border-border bg-card p-5" aria-labelledby="share-board">
              <h2 id="share-board" className="text-base font-semibold text-ink">Share as a board</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Creates a link containing these {tracked.length} {tracked.length === 1 ? "job" : "jobs"} — anyone with the link can view and save them. Notes stay private.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label htmlFor="board-name" className="sr-only">Board name</label>
                <input id="board-name" value={boardName} onChange={(e) => setBoardName(e.target.value)}
                  className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-background px-3 text-base text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm" />
                <Button type="button" onClick={shareBoard} className="h-11 rounded-lg">
                  {copied ? "Link copied" : "Copy board link"}
                </Button>
              </div>
            </section>

            {STAGES.map((stage) => {
              const rows = tracked.filter((t) => t.stage === stage);
              if (!rows.length) return null;
              return (
                <section key={stage} className="mt-8" aria-labelledby={`stage-${stage}`}>
                  <h2 id={`stage-${stage}`} className="text-lg font-semibold text-ink">
                    {stage} <span className="text-sm font-normal text-muted-foreground">({rows.length})</span>
                  </h2>
                  <div className="job-list mt-3">
                    {rows.map((t) => <TrackedRow key={t.key} t={t} />)}
                  </div>
                </section>
              );
            })}
          </>
        )}

        <HiddenSection />
      </div>
    </Layout>
  );
}

/** Where hidden jobs/companies live: find and unhide them here. */
function HiddenSection() {
  const state = useLocalJobs();
  const total = hiddenCount(state);
  const prettify = (slug: string) =>
    slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <section id="hidden" aria-labelledby="hidden-heading" className="mt-12 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="hidden-heading" className="text-lg font-semibold text-ink">
          Hidden <span className="text-sm font-normal text-muted-foreground">({total})</span>
        </h2>
        {total > 0 && (
          <button type="button" onClick={() => updateLocalJobs(unhideAll)}
            className="inline-flex min-h-10 items-center px-2 text-sm font-medium text-primary underline-offset-2 hover:underline">
            Unhide all
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Hidden jobs and companies never appear in your results on this browser. Unhide one to see it again.
      </p>
      {total === 0 ? (
        <p className="mt-3 rounded-[10px] border border-border bg-card px-5 py-6 text-sm text-muted-foreground">
          Nothing hidden. Use <strong>Hide</strong> or <strong>Hide company</strong> on any job and it will be listed here.
        </p>
      ) : (
        <div className="job-list mt-3">
          {state.hiddenJobs.map((key) => {
            const d = state.hiddenJobDetails?.[key];
            return (
              <article key={key} className="flex flex-wrap items-center justify-between gap-3 bg-card p-4 sm:px-5">
                <div className="min-w-0">
                  <h3 className="break-words text-[1.0625rem] leading-snug">
                    <Link to={`/job/${d?.slug ?? key}`} className="text-ink hover:text-primary">
                      {d?.title ?? prettify(key)}
                    </Link>
                  </h3>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    Hidden job{d?.company && <> · {d.company}</>}
                    {d?.location && <> · {d.location}</>}
                    {d?.salary && <> · <span className="font-medium tabular-nums text-ink-2">{d.salary}</span></>}
                  </p>
                </div>
                <button type="button" onClick={() => updateLocalJobs((s) => unhideJobKey(s, key))}
                  className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border px-3.5 text-sm font-medium text-ink-2 hover:border-primary/50 hover:text-ink">
                  Unhide
                </button>
              </article>
            );
          })}
          {state.hiddenCompanies.map((key) => (
            <article key={key} className="flex flex-wrap items-center justify-between gap-3 bg-card p-4 sm:px-5">
              <div className="min-w-0">
                <h3 className="break-words text-[1.0625rem] leading-snug text-ink">
                  {state.hiddenCompanyNames?.[key] ?? prettify(key)}
                </h3>
                <p className="mt-1 text-[13px] text-muted-foreground">Hidden company — all its jobs are removed from your results</p>
              </div>
              <button type="button" onClick={() => updateLocalJobs((s) => unhideCompanyKey(s, key))}
                className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border px-3.5 text-sm font-medium text-ink-2 hover:border-primary/50 hover:text-ink">
                Unhide
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function TrackedRow({ t }: { t: TrackedJob }) {
  return (
    <article className="bg-card p-4 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words text-[1.0625rem] leading-snug">
            <Link to={`/job/${t.slug}`} className="text-ink hover:text-primary">{t.title}</Link>
          </h3>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {t.company}
            {t.location && <> · {t.location}</>}
            {t.salary && <> · <span className="font-medium tabular-nums text-ink-2">{t.salary}</span></>}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor={`stage-${t.key}`} className="sr-only">Stage for {t.title}</label>
          <select id={`stage-${t.key}`} value={t.stage}
            onChange={(e) => updateLocalJobs((s) => setTrackedStage(s, t.key, e.target.value as Stage))}
            className="h-10 rounded-lg border border-border bg-card px-2 text-sm font-medium text-ink-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" onClick={() => updateLocalJobs((s) => removeTracked(s, t.key))}
            className="inline-flex min-h-10 items-center px-2 text-sm font-medium text-muted-foreground hover:text-destructive">
            Remove
          </button>
        </div>
      </div>
      <label htmlFor={`notes-${t.key}`} className="sr-only">Notes for {t.title}</label>
      <textarea id={`notes-${t.key}`} value={t.notes} rows={t.notes ? 2 : 1}
        placeholder="Private notes (deadline, contact, follow-up date…)"
        onChange={(e) => updateLocalJobs((s) => setNotes(s, t.key, e.target.value))}
        className="mt-3 w-full rounded-lg border border-input bg-background px-3 py-2 text-base text-ink placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm" />
    </article>
  );
}

export function Board() {
  const [params] = useSearchParams();
  const board = decodeBoard(params.get("b"));
  const [added, setAdded] = useState(false);
  return (
    <Layout>
      <Seo title={board ? `${board.name} — Eplicant` : "Shared board — Eplicant"} description="A shared shortlist of remote jobs on Eplicant." canonical="https://eplicant.com/board" noindex />
      <div className="container max-w-[860px] py-10 md:py-14">
        {!board ? (
          <>
            <h1 className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">This board link is incomplete</h1>
            <p className="mt-2 text-[15px] text-muted-foreground">The jobs are encoded in the link itself, so it may have been cut off when copied.</p>
            <Button asChild className="mt-5 rounded-lg"><Link to="/">Browse remote jobs</Link></Button>
          </>
        ) : (
          <>
            <h1 className="text-[clamp(1.75rem,3.5vw,2.5rem)] font-bold text-ink">{board.name}</h1>
            <p className="mt-2 text-[15px] text-muted-foreground">
              {board.items.length} shared {board.items.length === 1 ? "job" : "jobs"} · apply links are free for everyone.
            </p>
            <Button type="button" className="mt-4 h-11 rounded-lg" disabled={added}
              onClick={() => { updateLocalJobs((s) => addBoardToTracker(s, board.items)); setAdded(true); }}>
              {added ? "Saved to your tracker" : "Save all to my tracker"}
            </Button>
            <div className="job-list mt-6">
              {board.items.map((i) => (
                <article key={i.slug} className="bg-card p-4 sm:px-5">
                  <h2 className="break-words text-[1.0625rem] leading-snug">
                    <Link to={`/job/${i.slug}`} className="text-ink hover:text-primary">{i.title}</Link>
                  </h2>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {i.company}
                    {i.location && <> · {i.location}</>}
                    {i.salary && <> · <span className="font-medium tabular-nums text-ink-2">{i.salary}</span></>}
                  </p>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
