import { useSyncExternalStore } from "react";
import type { Job } from "@/types/job";
import { displaySalary } from "@/lib/seo";

/**
 * D1-safe personalisation (Isaac, 2027-01-02): hide job/company,
 * mark applied, job tracker and shareable boards live ONLY in this
 * browser's localStorage. Zero server calls, zero D1 reads/writes.
 * A board share-link encodes the jobs in the URL itself.
 */

export const STAGES = ["Saved", "Applied", "Interviewing", "Offer", "Rejected", "Ghosted"] as const;
export type Stage = (typeof STAGES)[number];

export interface TrackedJob {
  key: string;
  slug: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
  stage: Stage;
  notes: string;
  updatedAt: string;
}

export interface HiddenJobDetail {
  slug: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
}

export interface LocalJobsState {
  hiddenJobs: string[];
  hiddenCompanies: string[];
  /** Snapshots so Tracker can list hidden jobs by title (older saves may lack these). */
  hiddenJobDetails: Record<string, HiddenJobDetail>;
  /** Display names for hidden companies, keyed by companyKey (older saves may lack these). */
  hiddenCompanyNames: Record<string, string>;
  tracked: Record<string, TrackedJob>;
}

export const EMPTY_STATE: LocalJobsState = { hiddenJobs: [], hiddenCompanies: [], hiddenJobDetails: {}, hiddenCompanyNames: {}, tracked: {} };
const STORAGE_KEY = "eplicant.localJobs.v1";
const EVENT = "eplicant:local-jobs";

export const jobKey = (job: Pick<Job, "slug" | "id">) => job.slug || job.id;
export const companyKey = (company: string) => company.trim().toLowerCase().replace(/\s+/g, " ");

export function snapshotJob(job: Job): Omit<TrackedJob, "stage" | "notes" | "updatedAt"> {
  return {
    key: jobKey(job),
    slug: jobKey(job),
    title: job.title,
    company: job.company,
    location: job.location,
    salary: displaySalary(job),
  };
}

export function isHidden(job: Pick<Job, "slug" | "id" | "company">, s: LocalJobsState): boolean {
  return s.hiddenJobs.includes(jobKey(job)) || s.hiddenCompanies.includes(companyKey(job.company));
}

/** "Verified live today" from the employer's board last_seen_at. Null = unknown, show nothing. */
export function freshnessLabel(lastSeenAt: string | null | undefined, now = Date.now()): string | null {
  if (!lastSeenAt) return null;
  const t = new Date(lastSeenAt).getTime();
  if (isNaN(t)) return null;
  const days = Math.floor((now - t) / 86_400_000);
  if (days <= 0) return "Verified live today";
  if (days === 1) return "Verified live yesterday";
  if (days <= 7) return `Verified live ${days}d ago`;
  return null; // stale: don't claim freshness we can't stand behind
}

/* ---------- pure state transitions (unit-tested) ---------- */

export function hideJob(s: LocalJobsState, job: Job): LocalJobsState {
  const key = jobKey(job);
  const { slug, title, company, location, salary } = snapshotJob(job);
  return {
    ...s,
    hiddenJobs: s.hiddenJobs.includes(key) ? s.hiddenJobs : [...s.hiddenJobs, key],
    hiddenJobDetails: { ...(s.hiddenJobDetails ?? {}), [key]: { slug, title, company, location, salary } },
  };
}
export function hideCompany(s: LocalJobsState, job: Job): LocalJobsState {
  const key = companyKey(job.company);
  return {
    ...s,
    hiddenCompanies: s.hiddenCompanies.includes(key) ? s.hiddenCompanies : [...s.hiddenCompanies, key],
    hiddenCompanyNames: { ...(s.hiddenCompanyNames ?? {}), [key]: job.company },
  };
}
export const unhideJobKey = (s: LocalJobsState, key: string): LocalJobsState => {
  const hiddenJobDetails = { ...(s.hiddenJobDetails ?? {}) };
  delete hiddenJobDetails[key];
  return { ...s, hiddenJobs: s.hiddenJobs.filter((k) => k !== key), hiddenJobDetails };
};
export const unhideCompanyKey = (s: LocalJobsState, key: string): LocalJobsState => {
  const hiddenCompanyNames = { ...(s.hiddenCompanyNames ?? {}) };
  delete hiddenCompanyNames[key];
  return { ...s, hiddenCompanies: s.hiddenCompanies.filter((k) => k !== key), hiddenCompanyNames };
};
export const unhideJob = (s: LocalJobsState, job: Pick<Job, "slug" | "id" | "company">): LocalJobsState =>
  unhideCompanyKey(unhideJobKey(s, jobKey(job)), companyKey(job.company));
export const unhideAll = (s: LocalJobsState): LocalJobsState => ({
  ...s, hiddenJobs: [], hiddenCompanies: [], hiddenJobDetails: {}, hiddenCompanyNames: {},
});
export const hiddenCount = (s: LocalJobsState): number => s.hiddenJobs.length + s.hiddenCompanies.length;

export function setStage(s: LocalJobsState, job: Job, stage: Stage | null): LocalJobsState {
  const key = jobKey(job);
  const tracked = { ...s.tracked };
  if (!stage) delete tracked[key];
  else
    tracked[key] = {
      ...snapshotJob(job),
      stage,
      notes: tracked[key]?.notes ?? "",
      updatedAt: new Date().toISOString(),
    };
  return { ...s, tracked };
}

export function setTrackedStage(s: LocalJobsState, key: string, stage: Stage): LocalJobsState {
  const t = s.tracked[key];
  if (!t) return s;
  return { ...s, tracked: { ...s.tracked, [key]: { ...t, stage, updatedAt: new Date().toISOString() } } };
}
export function setNotes(s: LocalJobsState, key: string, notes: string): LocalJobsState {
  const t = s.tracked[key];
  if (!t) return s;
  return { ...s, tracked: { ...s.tracked, [key]: { ...t, notes, updatedAt: new Date().toISOString() } } };
}
export function removeTracked(s: LocalJobsState, key: string): LocalJobsState {
  const tracked = { ...s.tracked };
  delete tracked[key];
  return { ...s, tracked };
}
export function addBoardToTracker(s: LocalJobsState, items: BoardItem[]): LocalJobsState {
  const tracked = { ...s.tracked };
  for (const i of items)
    if (!tracked[i.slug])
      tracked[i.slug] = { ...i, key: i.slug, stage: "Saved", notes: "", updatedAt: new Date().toISOString() };
  return { ...s, tracked };
}

/* ---------- boards: jobs encoded in the share link, no database ---------- */

export interface BoardItem {
  slug: string;
  title: string;
  company: string;
  location: string | null;
  salary: string | null;
}
export interface Board {
  name: string;
  items: BoardItem[];
}

const b64urlEncode = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlDecode = (code: string) => {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(code.length / 4) * 4, "=");
  return new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
};

export function encodeBoard(board: Board): string {
  const items = board.items.slice(0, 100).map((i) => [i.slug, i.title, i.company, i.location, i.salary]);
  return b64urlEncode(JSON.stringify({ v: 1, n: board.name.slice(0, 80), i: items }));
}
export const boardPath = (board: Board) => `/board?b=${encodeBoard(board)}`;

export function decodeBoard(code: string | null): Board | null {
  if (!code || code.length > 60_000) return null;
  try {
    const raw = JSON.parse(b64urlDecode(code));
    if (raw?.v !== 1 || !Array.isArray(raw.i)) return null;
    const items: BoardItem[] = raw.i
      .filter((r: unknown) => Array.isArray(r) && typeof r[0] === "string" && typeof r[1] === "string")
      .slice(0, 100)
      .map((r: unknown[]) => ({
        slug: String(r[0]).slice(0, 200),
        title: String(r[1]).slice(0, 200),
        company: String(r[2] ?? "").slice(0, 120),
        location: r[3] ? String(r[3]).slice(0, 120) : null,
        salary: r[4] ? String(r[4]).slice(0, 80) : null,
      }));
    return items.length ? { name: String(raw.n || "Shared jobs").slice(0, 80), items } : null;
  } catch {
    return null;
  }
}

/* ---------- localStorage store ---------- */

let cache: LocalJobsState | null = null;

function load(): LocalJobsState {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    cache =
      parsed && Array.isArray(parsed.hiddenJobs) && Array.isArray(parsed.hiddenCompanies) && parsed.tracked
        ? {
            ...EMPTY_STATE,
            ...parsed,
            hiddenJobDetails: parsed.hiddenJobDetails ?? {},
            hiddenCompanyNames: parsed.hiddenCompanyNames ?? {},
          }
        : EMPTY_STATE;
  } catch {
    cache = EMPTY_STATE;
  }
  return cache;
}

export function updateLocalJobs(fn: (s: LocalJobsState) => LocalJobsState) {
  cache = fn(load());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    /* storage full/blocked: keep in-memory state for this session */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cache = null;
    cb();
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useLocalJobs(): LocalJobsState {
  return useSyncExternalStore(subscribe, load, () => EMPTY_STATE);
}
