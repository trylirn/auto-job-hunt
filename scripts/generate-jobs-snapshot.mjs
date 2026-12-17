#!/usr/bin/env node
/**
 * Regenerate functions/_shared/jobs-snapshot.js — the static quota fallback.
 *
 * Replays the cron Worker's board fetch + remote/publishable gates
 * (worker/src/index.js) against the live ATS boards, then stores the
 * up to 2,000 jobs plus derived counts. The API serves this snapshot
 * whenever D1 errors (e.g. free-tier rows-read quota exhausted), so the
 * homepage keeps rendering jobs with zero D1 reads.
 *
 * Run: node scripts/generate-jobs-snapshot.mjs
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import {
  GREENHOUSE_COMPANIES, LEVER_COMPANIES, ASHBY_COMPANIES, BREEZY_COMPANIES,
} from "../worker/src/ats-companies.js";
import { COUNTRY_HUBS, REMOTE_CATEGORIES } from "../functions/_shared/seo-data.js";
import { hubLocationMatches, isWorldwideLocation } from "../functions/_shared/location-match.js";

const UA = { "User-Agent": "EplicantBot/1.0 (+https://eplicant.com)" };
const strOrNull = (v) => {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t : null;
};
const isoOrNull = (v) => {
  if (v == null || v === "") return null;
  const t = typeof v === "number" ? v : Date.parse(String(v));
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};
const logo = (slug) => {
  const base = String(slug).replace(/\d+$/, "") || String(slug);
  const domain = base.includes(".") ? base : `${base}.com`;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
};

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", rsquo: "\u2019",
  lsquo: "\u2018", ldquo: "\u201c", rdquo: "\u201d", bull: "\u2022",
  middot: "\u00b7", eacute: "\u00e9" };
function decodeEntities(input) {
  let out = input;
  for (let pass = 0; pass < 2; pass++) {
    out = out
      .replace(/&#x([0-9a-f]+);/gi, (_m, h) => { try { return String.fromCodePoint(parseInt(h, 16)); } catch { return ""; } })
      .replace(/&#(\d+);/g, (_m, d) => { try { return String.fromCodePoint(parseInt(d, 10)); } catch { return ""; } })
      .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);
  }
  return out;
}
function htmlToText(input) {
  if (!input) return "";
  let s = decodeEntities(String(input));
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|h[1-6]|tr|ul|ol|blockquote)>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n\u2022 ")
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(s).replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function mapLimit(items, limit, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) out.push(...await fn(items[i++]));
  }));
  return out;
}
async function getJson(url) {
  const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}
const board = (companies, fn) => mapLimit(companies, 12, async (c) => {
  try { return await fn(c); } catch { return []; }
});

const fetchers = [
  () => board(GREENHOUSE_COMPANIES, async (c) => {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs?content=true`);
    return (d.jobs || []).filter((j) => j?.id != null).map((j) => ({
      title: j.title || "Untitled", company: c.name,
      location: strOrNull(j.location?.name) || "Remote", job_type: null,
      category: "jobs", description: j.content ? htmlToText(j.content) : null,
      url: j.absolute_url || null, source: "greenhouse",
      external_id: `${c.slug}-${j.id}`, posted_at: isoOrNull(j.updated_at),
      salary: null, tags: null, company_logo: logo(c.slug), is_remote: false,
    }));
  }),
  () => board(LEVER_COMPANIES, async (c) => {
    const d = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`);
    if (!Array.isArray(d)) return [];
    return d.filter((j) => j?.id != null).map((j) => ({
      title: j.text || "Untitled", company: c.name,
      location: strOrNull(j.categories?.location) || "Remote",
      job_type: strOrNull(j.categories?.commitment), category: "jobs",
      description: j.descriptionPlain || (j.description ? htmlToText(j.description) : null),
      url: j.hostedUrl || j.applyUrl || null, source: "lever",
      external_id: `${c.slug}-${j.id}`, posted_at: isoOrNull(j.createdAt),
      salary: null, tags: j.categories?.team ? [String(j.categories.team)] : null,
      company_logo: logo(c.slug),
      is_remote: /remote/i.test(j.workplaceType || j.categories?.location || ""),
      workplace_type: strOrNull(j.workplaceType),
    }));
  }),
  () => board(ASHBY_COMPANIES, async (c) => {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug)}?includeCompensation=true`);
    return (d.jobs || []).filter((j) => j?.id != null).map((j) => ({
      title: j.title || "Untitled", company: c.name,
      location: strOrNull(typeof j.location === "string" ? j.location : j.location?.name) || "Remote",
      job_type: strOrNull(j.employmentType), category: "jobs",
      description: j.descriptionPlain || (j.descriptionHtml ? htmlToText(j.descriptionHtml) : null),
      url: j.applyUrl || j.jobUrl || null, source: "ashby",
      external_id: `${c.slug}-${j.id}`, posted_at: isoOrNull(j.publishedAt),
      salary: strOrNull(j.compensation?.compensationTierSummary),
      tags: j.department ? [String(j.department)] : null,
      company_logo: logo(c.slug), is_remote: j.isRemote === true,
      workplace_type: strOrNull(j.workplaceType),
    }));
  }),
  () => board(BREEZY_COMPANIES, async (c) => {
    const d = await getJson(`https://${c.slug}.breezy.hr/json`);
    if (!Array.isArray(d)) return [];
    return d.filter((j) => j?.id != null).map((j) => {
      const loc = [j.location?.city, j.location?.country?.name].filter(Boolean).join(", ");
      return {
        title: j.name || j.position || "Untitled", company: c.name,
        location: j.location?.is_remote ? "Remote" : loc || "Remote",
        job_type: strOrNull(j.type?.name), category: "jobs",
        description: j.description ? htmlToText(j.description) : null,
        url: j.url || null, source: "breezy",
        external_id: `${c.slug}-${j.id}`,
        posted_at: isoOrNull(j.published_date || j.creation_date),
        salary: null, tags: j.department ? [String(j.department)] : null,
        company_logo: logo(c.slug), is_remote: j.location?.is_remote === true,
      };
    });
  }),
];

// Same gates as worker/src/index.js fetchSlice/isPublishable.
const REMOTE_RE = /\b(remote|work from home|work-from-home|home[- ]based|telecommut\w*|distributed team|anywhere in the world|fully remote|virtual position)\b/i;
const NOT_REMOTE_RE = /\b(hybrid|on[- ]?site|onsite|in[- ]person|in[- ]office|must relocate|relocation required)\b/i;
const REMOTE_STRONG_RE =
  /\b(fully[- ]remote|100%\s*remote|remote[- ]first|work remotely|working remotely|remote working|remote (role|position|job|opportunity|within|in|from|across)|(?:role|position|job) is remote|work from home|home[- ]based|telecommut\w*|distributed (team|company|workforce)|anywhere in the world|virtual position)\b/i;
// Explicit remote evidence only (mirror worker/src/index.js hasRemoteEvidence):
// a bare "remote" mention in a long description let city office roles in.
const REMOTE_VERY_STRONG_RE =
  /\b(fully[- ]remote|100%\s*remote|remote[- ]first|(?:role|position|job) is remote|this is a remote|work remotely from|remote[- ]only)\b/i;
function hasRemoteEvidence(j) {
  if (j.is_remote === true) return true;
  if (REMOTE_RE.test(`${j.title ?? ""} ${j.location ?? ""} ${j.job_type ?? ""}`)) return true;
  const desc = j.description ?? "";
  // City-style locations ("Seattle, Washington, United States") need
  // unambiguous remote wording; a perks-section "remote work" mention in a
  // long description is not evidence the role itself is remote.
  if (String(j.location ?? "").includes(",")) return REMOTE_VERY_STRONG_RE.test(desc);
  return REMOTE_STRONG_RE.test(desc);
}
function isFresh(postedAt) {
  if (!postedAt) return true;
  const t = Date.parse(postedAt);
  if (Number.isNaN(t)) return true;
  const age = Date.now() - t;
  return age >= -864e5 && age <= 30 * 864e5;
}
function publishable(j) {
  const url = typeof j.url === "string" ? j.url.trim() : "";
  const desc = typeof j.description === "string" ? j.description.trim() : "";
  return (/^https?:\/\//i.test(url) || /^mailto:/i.test(url)) &&
    desc.length >= 200 && desc.split(/\s+/).filter(Boolean).length >= 40 &&
    isFresh(j.posted_at);
}
const worldwide = isWorldwideLocation;
// Office-required veto, ported from worker/src/index.js.
const OFFICE_REQUIRED_PATTERNS = [
  /\b(?:\d|one|two|three|four)\+?\s*(?:or more\s+)?days?\s+(?:a|per|each|every)\s+week\b[^.]{0,60}\b(?:offices?|on[- ]?site|in[- ]person)\b/i,
  /\b(?:offices?|on[- ]?site|in[- ]person)\b[^.]{0,40}\b(?:\d|one|two|three|four)\+?\s*days?\s+(?:a|per|each|every)\s+week\b/i,
  /\bat least\s+(?:\d|one|two|three|four)\s+days?\b[^.]{0,60}\boffice/i,
  /\b(?:this|the)\s+(?:role|position|job)\s+is\s+(?:a\s+)?(?:hybrid|on[- ]?site|in[- ]office|office[- ]based)\b/i,
  /\b(?:is|as)\s+a\s+hybrid\s+(?:role|position|job)\b/i,
  /\b(?:must|required to|expected to|need to)\s+(?:be\s+able\s+to\s+)?(?:work|commute|be)\s+(?:from|in|into|at)\s+(?:the|our)\s+[^.]{0,30}\boffices?\b/i,
  /\bin[- ]office\s+(?:\d|one|two|three|four)\s+days\b/i,
];
const NEGATION_BEFORE = /\b(?:not|no|never|don't|dont|doesn't|won't|isn't|without)\s+(?:\w+\s+){0,2}$/i;
function isOfficeRequired(job) {
  const text = `${job.location ?? ""} ${(job.description || "").replace(/<[^>]+>/g, " ")}`;
  return OFFICE_REQUIRED_PATTERNS.some((re) => {
    const global = new RegExp(re.source, "gi");
    for (const m of text.matchAll(global)) {
      if (!NEGATION_BEFORE.test(text.slice(Math.max(0, m.index - 30), m.index))) return true;
    }
    return false;
  });
}

const all = (await Promise.all(fetchers.map((f) => f()))).flat();
const seen = new Set();
const live = [];
for (const j of all) {
  const key = `${j.source}:${j.external_id}`;
  if (seen.has(key)) continue;
  seen.add(key);
  if (NOT_REMOTE_RE.test(`${j.title ?? ""} ${j.location ?? ""}`)) continue;
  if (j.workplace_type && NOT_REMOTE_RE.test(j.workplace_type)) continue;
  if (isOfficeRequired(j)) continue;
  if (!hasRemoteEvidence(j)) continue;
  if (!publishable(j)) continue;
  live.push(j);
}
live.sort((a, b) => (b.posted_at || "").localeCompare(a.posted_at || ""));
if (live.length < 50) throw new Error(`Only ${live.length} publishable jobs — refusing to write a thin snapshot`);
// Prefer explicitly-remote locations (the board's promise) and one row per
// company+title, so the emergency homepage does not lead with office-city
// locations or duplicate postings.
const explicitRemote = (j) => j.is_remote === true ||
  /remote|worldwide|global|anywhere/i.test(j.location || "");
const MAX_SNAPSHOT_JOBS = 2000;
const MAX_PER_COMPANY = 80;
const selected = [];
const seenTitle = new Set();
const perCompany = new Map();
const take = (j, cap) => {
  const key = `${j.company}\u0000${j.title}\u0000${j.location || ""}`.toLowerCase();
  if (seenTitle.has(key)) return;
  if ((perCompany.get(j.company) || 0) >= cap) return;
  seenTitle.add(key);
  perCompany.set(j.company, (perCompany.get(j.company) || 0) + 1);
  selected.push(j);
};
// Phase A: up to 10 per company so every hiring company page/search works
// in fallback, even companies whose locations are not explicitly "Remote".
for (const j of live) {
  take(j, 10);
  if (selected.length === MAX_SNAPSHOT_JOBS) break;
}
// Phase B: fill with newest explicitly-remote roles, then the rest.
for (const pool of [live.filter(explicitRemote), live]) {
  for (const j of pool) {
    take(j, MAX_PER_COMPANY);
    if (selected.length === MAX_SNAPSHOT_JOBS) break;
  }
  if (selected.length === MAX_SNAPSHOT_JOBS) break;
}
selected.sort((a, b) => (b.posted_at || "").localeCompare(a.posted_at || ""));
const generatedAt = new Date().toISOString();
const toJob = (j) => {
  const hex = createHash("sha256").update(`${j.source}:${j.external_id}`).digest("hex");
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
  const base = String(j.title || "job").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)
    .replace(/-+$/g, "") || "job";
  const fullDesc = j.description || "";
  const desc = fullDesc.length > 1400
    ? fullDesc.slice(0, fullDesc.lastIndexOf(" ", 1400)) + "\u2026"
    : fullDesc;
  return {
    id, title: String(j.title).trim(), company: String(j.company).trim(),
    location: j.location || null, job_type: j.job_type || null,
    category: j.category || "jobs", description: desc, clean_description: desc,
    apply_url: null, url: null, source: j.source, external_id: null, members_only: true, // apply links are members-only; never in public snapshot
    posted_at: j.posted_at || null, salary: j.salary || null, tags: j.tags || null,
    company_logo: j.company_logo || null, is_remote: true,
    created_at: j.posted_at || generatedAt, listing_type: "job",
    slug: `${base}-${id.slice(0, 8)}`, updated_at: generatedAt,
    apply_before: null, apply_before_date: null, archived_at: null,
    skills: null, employment_type: j.job_type || null,
    is_featured: false, featured_until: null,
  };
};

const companiesMap = new Map();
for (const j of selected) {
  const c = companiesMap.get(j.company) || {
    company: j.company, company_logo: j.company_logo || null, jobs: 0,
    worldwide: 0, latest_posted_at: null, categories: "jobs",
  };
  c.jobs++;
  if (worldwide(j.location)) c.worldwide++;
  if (j.posted_at && (!c.latest_posted_at || j.posted_at > c.latest_posted_at))
    c.latest_posted_at = j.posted_at;
  companiesMap.set(j.company, c);
}
const companies = [...companiesMap.values()]
  .sort((a, b) => b.jobs - a.jobs || a.company.localeCompare(b.company));

const hubCounts = {};
for (const h of COUNTRY_HUBS) {
  hubCounts[h.slug] = selected.filter((j) => hubLocationMatches(h.locationQuery, j.location)).length;
}
const categoryCounts = {};
for (const c of REMOTE_CATEGORIES) {
  const terms = c.titleTerms.map((t) => t.toLowerCase());
  let jobs = 0, ww = 0;
  for (const j of selected) {
    if (terms.some((t) => j.title.toLowerCase().includes(t))) {
      jobs++;
      if (worldwide(j.location)) ww++;
    }
  }
  categoryCounts[c.slug] = { jobs, worldwide: ww };
}

const snapshot = {
  generatedAt,
  // Counts derived from the snapshot itself so fallback stats, company
  // pages and search totals always agree with what visitors can browse.
  counts: {
    jobs: selected.length,
    worldwide: selected.filter((j) => worldwide(j.location)).length,
    companies: companies.length,
    lastChecked: generatedAt,
  },
  jobs: selected.map(toJob),
  companies,
  hubCounts,
  categoryCounts,
};

const out = `// GENERATED by scripts/generate-jobs-snapshot.mjs — do not edit by hand.
// Static quota fallback: up to 2,000 jobs + derived counts, replayed from
// the ATS boards with the cron Worker's gates. Served by the API only when
// D1 errors, so the homepage renders jobs with zero D1 reads.
export const JOBS_SNAPSHOT = ${JSON.stringify(snapshot)};
`;
writeFileSync(new URL("../functions/_shared/jobs-snapshot.js", import.meta.url), out);
writeFileSync(new URL("../public/jobs-snapshot.json", import.meta.url), JSON.stringify(snapshot));
console.log(`snapshot: ${snapshot.jobs.length} jobs stored, counts`, snapshot.counts,
  `(${(out.length / 1024).toFixed(0)} KB)`);
