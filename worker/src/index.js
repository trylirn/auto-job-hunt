// Eplicant automation Worker (Cloudflare Workers + D1).
//
// Port of the active Supabase edge functions:
//   - supabase/functions/fetch-jobs            (ATS boards only; legacy
//     aggregators retired, Himalayas paused — neither is ported)
//   - supabase/functions/archive-expired-listings
//   - supabase/functions/cleanup-old-listings
//   - supabase/functions/_shared/remote-check.ts
//   - supabase/functions/_shared/indexnow.ts
//
// Schedule (worker/wrangler.toml):
//   0 * * * *     fetch due ATS boards from the D1 registry (curated tier A
//                 every 2h; discovered tier B 12h / zero-yield tier C 48h).
//                 16 chained slices claim up to 150 due boards each, so
//                 hourly capacity (~2,400 boards) stays ahead of registry
//                 growth; per-board intervals still bound vendor load.
//   17 3 * * *    mark expired / non-remote / stale jobs closed, then
//                 delete jobs closed 5+ days ago (job-lifecycle.js)
//   Buffer crons  post the newest unposted job to Buffer/LinkedIn every
//                 40 minutes (Isaac 2026-12-29): :12/:52 in even UTC
//                 hours, :32 in odd UTC hours — a true 40-minute gap,
//                 offset from the hourly :00 fetch-slice burst (the
//                 old :02 slot collided with slice 0 hammering D1). src/buffer.js; needs
//                 BUFFER_ACCESS_TOKEN secret, migration 0003 dedupe table
//
// Manual runs: POST /run?task=fetch|archive|cleanup|all[&slice=0..7] with
// `Authorization: Bearer <CRON_SECRET>` (or CRON_TOKEN). No slice = start
// the full 8-slice chain at slice 0; an explicit slice without chain=1
// runs that slice only. Fails closed when neither secret is configured.
// GET / is a public health check.

import {
  GREENHOUSE_COMPANIES,
  LEVER_COMPANIES,
  ASHBY_COMPANIES,
  BREEZY_COMPANIES,
} from "./ats-companies.js";
import { postNextJobToBuffer } from "./buffer.js";
import { resolveJobSlugs } from "../../functions/_shared/job-slug.js";
import { maintainPrimaryFlags } from "../../functions/_shared/primary-flag.js";
import { jobFilterFields, maintainJobFilters } from "../../functions/_shared/job-filters.js";
import { runDailyDigest } from "./daily-digest.js";
import { NEW_ATS_FETCHERS } from "./ats-adapters.js";
import {
  ALL_BOARDS, seedRegistry, claimDueBoards, boardResultStatement,
  canonicalUrl, sha256Hex, jobFingerprint,
} from "./board-registry.js";
import { collapseJobs, capJobs, collapseExisting, capExisting } from "./collapse.js";
import { classifyWorldwide, isWorldwideLocation } from "./worldwide-audit.js";
import {
  CLOSED_RETENTION_DAYS, ensureClosedColumn, backfillClosedAt,
  markRemovedBoardJobsClosed, deleteClosedJobs,
} from "./job-lifecycle.js";

// Workers Free allows 50 subrequests per invocation. 331 boards / 8 slices
// = ~41 board calls per slice invocation, leaving headroom for D1 batches,
// a couple of Breezy detail pages, one IndexNow call and the one self-call
// that chains the next slice. The 2-hourly cron chains all 8 slices, so
// every board is checked once per event = every 2 hours.
const SLICES = 16;
const CONCURRENCY = 6;
const FETCH_TIMEOUT_MS = 8000;
// Larger batches = fewer D1 subrequests per slice (one batch() call each).
const INSERT_BATCH = 500;
// Hard cap on outbound fetch() calls per invocation, reserving the rest of
// the Free-plan 50 for D1 + IndexNow. Breezy hydration is the only
// discretionary fetch and is trimmed first when the budget runs low.
const MAX_FETCH_SUBREQUESTS = 600; // Workers Paid; Breezy hydration budget
let fetchSubrequests = 0;
const USER_AGENT = "EplicantBot/1.0 (+https://eplicant.com)";
// Permanent company directory: record every company seen so it stays
// listed after its last job expires/deletes (jobs expire normally).
function companySlug(name){return String(name??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/&/g," and ").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"")||"company"}
function isJunkCompanyName(name){const v=String(name??"").trim();if(!v)return true;
 if(/[0-9a-f]{8}[- ][0-9a-f]{4}[- ][0-9a-f]{4}[- ][0-9a-f]{4}[- ][0-9a-f]{12}/i.test(v))return true;
 if(/^[0-9a-f]{24,}$/i.test(v.replace(/[-_ ]/g,"")))return true;
 if(/myworkday(jobs)?/i.test(v)||/\bwd\d+\b[^a-z0-9]+[a-z0-9.-]*\bcom\b/i.test(v))return true;
 if(/^[\d\s.,-]+$/.test(v))return true;
 const words=v.toLowerCase().replace(/[-_~.]+/g," ").replace(/\s+/g," ").trim(),compact=words.replace(/ /g,"");
 if(/(referrals?useonly|referralonly|employeereferrals?|referrals?board|referrals?portal)/.test(compact))return true;
 if(/^[a-z]{0,3}referrals$/.test(compact))return true;
 if(/^(candidate experience|candidate experience team|talent pool|future opportunities|general application|prospects?|talent community)$/.test(words))return true;
 if(/\b(prospects|talent pool|future opportunities|general application)$/.test(words))return true;
 if(/(liboard|jobboard|careersboard)$/.test(compact)||v.toLowerCase()==="qualitygroup")return true;
 if(/^(third party|3rd party)\b/.test(words))return true;
 if(/^(test|testing|demo|sample|example|placeholder)( company| co| corp| inc| llc| account| employer| job| jobs| posting| post| posts)?$/.test(words))return true;
 if(/^(test|demo|sample)\d+$/.test(compact))return true;
 return /^(job posts?|jobs?|careers?|company|unknown|confidential|stealth|n\/?a|null|undefined)$/.test(words)}
let companiesTableReady=null;
async function rememberCompanies(db,rows,source="jobs"){
  try{
    if(!companiesTableReady)companiesTableReady=db.prepare(`CREATE TABLE IF NOT EXISTS companies(slug TEXT PRIMARY KEY,name TEXT NOT NULL,company_logo TEXT,first_seen_at TEXT,last_seen_at TEXT,source TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run().catch(e=>{companiesTableReady=null;throw e});
    await companiesTableReady;
    const bySlug=new Map();
    for(const r of rows??[]){const name=String(r?.company??"").trim();if(!name||isJunkCompanyName(name))continue;
      const slug=companySlug(name);if(!bySlug.has(slug))bySlug.set(slug,{slug,name,logo:r.company_logo??null,last:r.last_seen_at??null});}
    const list=[...bySlug.values()];
    for(let i=0;i<list.length;i+=100)
      await db.batch(list.slice(i,i+100).map(c=>db.prepare(
        // WHERE guard (2026-12-29 cost audit): an unchanged company row
        // is not rewritten on every board fetch; last_seen only needs
        // day granularity, a missing logo still fills immediately.
        `INSERT INTO companies(slug,name,company_logo,last_seen_at,source) VALUES(?,?,?,?,?)
         ON CONFLICT(slug) DO UPDATE SET company_logo=COALESCE(companies.company_logo,excluded.company_logo),
         last_seen_at=MAX(COALESCE(companies.last_seen_at,''),COALESCE(excluded.last_seen_at,''))
         WHERE (companies.company_logo IS NULL AND excluded.company_logo IS NOT NULL)
            OR COALESCE(companies.last_seen_at,'') < datetime(COALESCE(excluded.last_seen_at,''),'-6 days')`
      ).bind(c.slug,c.name,c.logo,c.last,source)));
  }catch(e){console.warn("rememberCompanies failed:",e?.message||e)}
}
async function syncCompaniesFromJobs(db){
  try{const{results}=await db.prepare(
    `SELECT company,MAX(company_logo) company_logo,MAX(COALESCE(last_seen_at,updated_at,created_at)) last_seen_at
     FROM jobs WHERE TRIM(company)<>''
       AND (source IS NULL OR source NOT IN ('himalayas','seed'))
       AND (listing_type IS NULL OR listing_type<>'opportunity')
       AND NOT (source='user_submission' AND COALESCE(payment_status,'pending')='pending')
     GROUP BY company`).all();
   await rememberCompanies(db,results);
  }catch(e){console.warn("syncCompaniesFromJobs failed:",e?.message||e)}
}


// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function timedFetch(input, init = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  fetchSubrequests++;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, {
      ...init,
      headers: { "User-Agent": USER_AGENT, ...(init.headers || {}) },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

/** Run tasks with bounded concurrency so ~41 board calls never stall a run. */
async function mapLimit(items, limit, fn) {
  const out = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      try {
        out.push(...(await fn(item)));
      } catch (_e) {
        // Individual board failures are logged inside fn.
      }
    }
  });
  await Promise.all(workers);
  return out;
}

function strOrNull(v) {
  if (typeof v !== "string") return null;
  const t = v.replace(/\s+/g, " ").trim();
  return t ? t : null;
}

/** Normalize a feed date to ISO 8601, or null when missing/unparseable. */
function isoOrNull(v) {
  if (v === null || v === undefined || v === "") return null;
  const t = typeof v === "number" ? v : Date.parse(String(v));
  if (!Number.isFinite(t)) return null;
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Best-effort company logo for curated ATS boards. None of those public APIs
// return a logo field, so guess the domain from the board slug and ask
// Google's favicon service. Greenhouse slugs often carry a numeric suffix
// (digitalocean98) and a few slugs are already domains (kraken.com).
function atsCompanyLogo(slug) {
  const base = String(slug).replace(/\d+$/, "") || String(slug);
  const domain = base.includes(".") ? base : `${base}.com`;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;
}


// ---------------------------------------------------------------------------
// HTML -> readable plain text (ported from fetch-jobs)
// ---------------------------------------------------------------------------

const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "\u2013",
  mdash: "\u2014", hellip: "\u2026", rsquo: "\u2019", lsquo: "\u2018",
  ldquo: "\u201c", rdquo: "\u201d", bull: "\u2022", middot: "\u00b7", eacute: "\u00e9",
};

function codePoint(n) {
  try {
    return String.fromCodePoint(n);
  } catch {
    return "";
  }
}

/** Decode numeric + common named HTML entities (twice for double-escaped feeds). */
function decodeEntities(input) {
  let out = input;
  for (let pass = 0; pass < 2; pass++) {
    out = out
      .replace(/&#x([0-9a-f]+);/gi, (_m, h) => codePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_m, d) => codePoint(parseInt(d, 10)))
      .replace(/&([a-z]+);/gi, (m, name) => NAMED_ENTITIES[String(name).toLowerCase()] ?? m);
  }
  return out;
}

function htmlToText(input) {
  if (!input) return "";
  // Feeds sometimes ship escaped markup (&lt;p&gt;) — decode before stripping.
  let s = decodeEntities(String(input));
  s = s
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    // Preserve structure for the renderer: headings as markdown, list
    // items as single "• item" lines (never a lone bullet paragraph).
    .replace(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi, "\n\n## $1\n\n")
    .replace(/<li[^>]*>\s*(?:<p[^>]*>)?/gi, "\n\u2022 ")
    .replace(/<\/p>\s*<\/li>/gi, "")
    .replace(/<p[^>]*>\s*[\u2022\u00b7]\s*<\/p>/gi, "\n\u2022 ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|tr|ul|ol|blockquote)>/gi, "\n\n")
    .replace(/<\/(td|th)>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  s = decodeEntities(s);
  return s
    .replace(/\r/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// Remote-only checks (ported from supabase/functions/_shared/remote-check.ts;
// keep patterns in sync with OFFICE_REQUIRED_PATTERNS in src/lib/seo.ts)
// ---------------------------------------------------------------------------

const OFFICE_REQUIRED_PATTERNS = [
  /\b(?:\d|one|two|three|four)\+?\s*(?:or more\s+)?days?\s+(?:a|per|each|every)\s+week\b[^.]{0,60}\b(?:offices?|on[- ]?site|in[- ]person)\b/i,
  /\b(?:offices?|on[- ]?site|in[- ]person)\b[^.]{0,40}\b(?:\d|one|two|three|four)\+?\s*days?\s+(?:a|per|each|every)\s+week\b/i,
  /\bat least\s+(?:\d|one|two|three|four)\s+days?\b[^.]{0,60}\boffice/i,
  /\b(?:this|the)\s+(?:role|position|job)\s+is\s+(?:a\s+)?(?:hybrid|on[- ]?site|in[- ]office|office[- ]based)\b/i,
  /\b(?:is|as)\s+a\s+hybrid\s+(?:role|position|job)\b/i,
  /\bhybrid\s+(?:work|working|model|arrangement)\b/i,
  /\b(?:must|required to|expected to|need to)\s+(?:be\s+able\s+to\s+)?(?:work|commute|be)\s+(?:from|in|into|at)\s+(?:the|our)\s+[^.]{0,30}\boffices?\b/i,
  /\bin[- ]office\s+(?:\d|one|two|three|four)\s+days\b/i,
];

/** A match preceded by "not", "no", "never", "don't"… is the opposite. */
const NEGATION_BEFORE = /\b(?:not|no|never|don't|dont|doesn't|won't|isn't|without)\s+(?:\w+\s+){0,2}$/i;

function officeRequiredMatch(text) {
  if (!text) return null;
  for (const re of OFFICE_REQUIRED_PATTERNS) {
    const global = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
    for (const m of text.matchAll(global)) {
      const before = text.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
      if (!NEGATION_BEFORE.test(before)) return m[0];
    }
  }
  return null;
}

function toPlainText(html) {
  if (!html) return "";
  return String(html)
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function officeRequiredReason(job) {
  return officeRequiredMatch(
    `${job.location ?? ""} ${toPlainText(job.clean_description || job.description)}`
  );
}

function isOfficeRequired(job) {
  return officeRequiredReason(job) !== null;
}

// ---------------------------------------------------------------------------
// IndexNow (ported from supabase/functions/_shared/indexnow.ts)
// Key file: https://eplicant.com/8aac24519bd55434079e97180d8a080d.txt
// (public/8aac24519bd55434079e97180d8a080d.txt). The key is public by design.
// ---------------------------------------------------------------------------

const INDEXNOW_HOST = "eplicant.com";
const INDEXNOW_KEY = "8aac24519bd55434079e97180d8a080d";
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

/** Submit URLs to IndexNow. Never throws. Returns HTTP status codes. */
async function submitIndexNow(urls) {
  const list = Array.from(
    new Set(urls.filter((u) => typeof u === "string" && u.startsWith(`https://${INDEXNOW_HOST}/`)))
  );
  if (!list.length) return [];
  const statuses = [];
  for (let i = 0; i < list.length; i += 10000) {
    const urlList = list.slice(i, i + 10000);
    try {
      const res = await timedFetch(INDEXNOW_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          host: INDEXNOW_HOST,
          key: INDEXNOW_KEY,
          keyLocation: `https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`,
          urlList,
        }),
      });
      statuses.push(res.status);
      console.log(`IndexNow: ${urlList.length} URLs -> HTTP ${res.status}`);
    } catch (e) {
      console.warn("IndexNow request failed:", e?.message || e);
      statuses.push(0);
    }
  }
  return statuses;
}

function jobUrl(job) {
  return `https://${INDEXNOW_HOST}/job/${job.slug || job.id}`;
}

// ---------------------------------------------------------------------------
// ATS board fetchers. Each returns normalized jobs:
// { title, company, location, job_type, category, listing_type, description,
//   url, source, external_id, posted_at, salary, tags[], company_logo,
//   is_remote }
// ---------------------------------------------------------------------------

async function fetchGreenhouseBoards(companies) {
  return mapLimit(companies, CONCURRENCY, async (c) => {
    try {
      const res = await timedFetch(
        `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(c.slug)}/jobs?content=true`
      );
      if (!res.ok) {
        console.log(`Greenhouse skip ${c.slug} (${res.status})`);
        return [];
      }
      const data = await res.json();
      return (data.jobs || [])
        .filter((j) => j && j.id !== null && j.id !== undefined)
        .map((j) => ({
          title: j.title || "Untitled",
          company: c.name,
          location: strOrNull(j.location?.name) || "Remote",
          job_type: null,
          category: "jobs",
          listing_type: "job",
          description: j.content ? htmlToText(j.content) : null,
          url: j.absolute_url || null,
          source: "greenhouse",
          external_id: `${c.slug}-${j.id}`,
          posted_at: isoOrNull(j.updated_at),
          salary: null,
          tags: null,
          company_logo: atsCompanyLogo(c.slug),
          is_remote: false,
        }));
    } catch (e) {
      console.log(`Greenhouse error ${c.slug}: ${e?.message || e}`);
      return [];
    }
  });
}

async function fetchLeverBoards(companies) {
  return mapLimit(companies, CONCURRENCY, async (c) => {
    try {
      let res = await timedFetch(
        `https://api.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`
      );
      // EU-hosted boards 404 on the US API; discovery validates against
      // both, so the worker must too or EU boards never yield.
      if (!res.ok) {
        res = await timedFetch(
          `https://api.eu.lever.co/v0/postings/${encodeURIComponent(c.slug)}?mode=json`
        );
      }
      if (!res.ok) {
        console.log(`Lever skip ${c.slug} (${res.status})`);
        return [];
      }
      const postings = await res.json();
      if (!Array.isArray(postings)) return [];
      return postings
        .filter((j) => j && j.id !== null && j.id !== undefined)
        .map((j) => ({
          title: j.text || "Untitled",
          company: c.name,
          location: strOrNull(j.categories?.location) || "Remote",
          job_type: strOrNull(j.categories?.commitment),
          category: "jobs",
          listing_type: "job",
          description: j.descriptionPlain || (j.description ? htmlToText(j.description) : null),
          url: j.hostedUrl || j.applyUrl || null,
          source: "lever",
          external_id: `${c.slug}-${j.id}`,
          posted_at: isoOrNull(j.createdAt),
          salary: null,
          tags: j.categories?.team ? [String(j.categories.team)] : null,
          company_logo: atsCompanyLogo(c.slug),
          is_remote: /remote/i.test(j.workplaceType || j.categories?.location || ""),
          // Explicit hybrid/on-site must veto the text-based remote check:
          // hybrid postings often still say "remote" in the description.
          workplace_type: strOrNull(j.workplaceType),
        }));
    } catch (e) {
      console.log(`Lever error ${c.slug}: ${e?.message || e}`);
      return [];
    }
  });
}

async function fetchAshbyBoards(companies) {
  return mapLimit(companies, CONCURRENCY, async (c) => {
    try {
      const res = await timedFetch(
        `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(c.slug)}?includeCompensation=true`
      );
      if (!res.ok) {
        console.log(`Ashby skip ${c.slug} (${res.status})`);
        return [];
      }
      const data = await res.json();
      return (data.jobs || [])
        .filter((j) => j && j.id !== null && j.id !== undefined)
        .map((j) => ({
          title: j.title || "Untitled",
          company: c.name,
          location: [
            strOrNull(typeof j.location === "string" ? j.location : j.location?.name),
            ...(Array.isArray(j.secondaryLocations)
              ? j.secondaryLocations.map((l) => strOrNull(typeof l === "string" ? l : l?.name || l?.location))
              : []),
          ].filter(Boolean).join("; ") || "Remote",
          job_type: strOrNull(j.employmentType),
          category: "jobs",
          listing_type: "job",
          description:
            j.descriptionPlain || (j.descriptionHtml ? htmlToText(j.descriptionHtml) : null),
          url: j.applyUrl || j.jobUrl || null,
          source: "ashby",
          external_id: `${c.slug}-${j.id}`,
          posted_at: isoOrNull(j.publishedAt),
          salary: strOrNull(j.compensation?.compensationTierSummary),
          tags: j.department ? [String(j.department)] : null,
          company_logo: atsCompanyLogo(c.slug),
          is_remote: j.isRemote === true,
          workplace_type: strOrNull(j.workplaceType),
        }));
    } catch (e) {
      console.log(`Ashby error ${c.slug}: ${e?.message || e}`);
      return [];
    }
  });
}

// Breezy's /json board feed omits descriptions, so each posting page is
// fetched: first the JobPosting JSON-LD block, then the rendered
// <div class="description"> body as a fallback.
function extractDescriptionDiv(html) {
  const open = html.search(/<div[^>]*class="description"[^>]*>/i);
  if (open === -1) return null;
  const startTag = html.slice(open).match(/<div[^>]*class="description"[^>]*>/i);
  if (!startTag) return null;
  const i = open + startTag[0].length;
  let depth = 1;
  const tag = /<\/?div\b[^>]*>/gi;
  tag.lastIndex = i;
  let m;
  while ((m = tag.exec(html))) {
    depth += m[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(i, m.index);
  }
  return null;
}

async function fetchBreezyDescription(url) {
  try {
    const res = await timedFetch(url);
    if (!res.ok) return null;
    const html = await res.text();
    const blocks = html.match(
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
    );
    for (const block of blocks || []) {
      const raw = block.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "");
      try {
        const parsed = JSON.parse(raw);
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const n of nodes) {
          if (n && n["@type"] === "JobPosting" && n.description) {
            const text = htmlToText(String(n.description));
            if (text.length >= 200) return text;
          }
        }
      } catch (_e) {
        // Ignore malformed JSON-LD blocks.
      }
    }
    const div = extractDescriptionDiv(html);
    if (div) {
      const text = htmlToText(div);
      if (text.length >= 200) return text;
    }
    return null;
  } catch (_e) {
    return null;
  }
}

async function fetchBreezyBoards(companies, db) {
  const jobs = await mapLimit(companies, CONCURRENCY, async (c) => {
    try {
      const res = await timedFetch(`https://${c.slug}.breezy.hr/json?verbose=true`);
      if (!res.ok) {
        console.log(`Breezy skip ${c.slug} (${res.status})`);
        return [];
      }
      const postings = await res.json();
      if (!Array.isArray(postings)) return [];
      return postings
        .filter((j) => j && j.id !== null && j.id !== undefined)
        .map((j) => {
          const loc = [j.location?.city, j.location?.country?.name].filter(Boolean).join(", ");
          return {
            title: j.name || j.position || "Untitled",
            company: c.name,
            location: j.location?.is_remote ? "Remote" : loc || "Remote",
            job_type: strOrNull(j.type?.name),
            category: "jobs",
            listing_type: "job",
            description: j.description ? htmlToText(j.description) : null,
            url: j.url || null,
            source: "breezy",
            external_id: `${c.slug}-${j.id}`,
            posted_at: isoOrNull(j.published_date || j.creation_date),
            salary: null,
            tags: j.department ? [String(j.department)] : null,
            company_logo: atsCompanyLogo(c.slug),
            is_remote: j.location?.is_remote === true,
          };
        });
    } catch (e) {
      console.log(`Breezy error ${c.slug}: ${e?.message || e}`);
      return [];
    }
  });

  // Hydrate thin descriptions from each posting page (bounded work per run).
  // Only remote-likely postings are worth a page fetch, and postings already
  // in D1 would be INSERT OR IGNOREd anyway — re-hydrating them every hour
  // was the bulk of this Worker's subrequests.
  let needsDetail = jobs.filter(
    (j) =>
      j.url &&
      (j.description || "").length < 200 &&
      (j.is_remote === true ||
        REMOTE_RE.test(`${j.title ?? ""} ${j.location ?? ""} ${j.description ?? ""}`)) &&
      !NOT_REMOTE_RE.test(`${j.title ?? ""} ${j.location ?? ""}`)
  );
  if (db && needsDetail.length) {
    try {
      const known = new Set();
      for (let i = 0; i < needsDetail.length; i += 50) {
        const chunk = needsDetail.slice(i, i + 50);
        const placeholders = chunk.map(() => "?").join(",");
        const { results } = await db
          .prepare(
            `SELECT external_id FROM jobs
             WHERE source = 'breezy' AND external_id IN (${placeholders})`
          )
          .bind(...chunk.map((j) => j.external_id))
          .all();
        for (const r of results) known.add(r.external_id);
      }
      needsDetail = needsDetail.filter((j) => !known.has(j.external_id));
    } catch (e) {
      console.warn("Breezy known-job lookup failed, hydrating anyway:", e?.message || e);
    }
  }
  // Hydration is discretionary: only spend leftover fetch budget on it
  // (board calls already made + reserve for IndexNow). Rotate the window
  // per run so a backlog beyond the cap is eventually covered.
  const HYDRATE_CAP = Math.max(0, MAX_FETCH_SUBREQUESTS - fetchSubrequests - 1);
  if (needsDetail.length > HYDRATE_CAP) {
    const offset = (Math.floor(Date.now() / 7200000) * Math.max(HYDRATE_CAP, 1)) % needsDetail.length;
    needsDetail = needsDetail
      .slice(offset)
      .concat(needsDetail.slice(0, offset))
      .slice(0, HYDRATE_CAP);
  }
  await mapLimit(needsDetail, CONCURRENCY, async (j) => {
    const desc = await fetchBreezyDescription(j.url);
    if (desc) j.description = desc;
    return [];
  });

  return jobs;
}

// ---------------------------------------------------------------------------
// fetch task: filter, quality-gate, insert into D1
// ---------------------------------------------------------------------------

const REMOTE_RE =
  /\b(remote|work from home|work-from-home|home[- ]based|telecommut\w*|distributed team|anywhere in the world|fully remote|virtual position)\b/i;
const NOT_REMOTE_RE = /\b(hybrid|on[- ]?site|onsite|in[- ]person|in[- ]office|must relocate|relocation required)\b/i;
const REMOTE_STRONG_RE =
  /\b(fully[- ]remote|100%\s*remote|remote[- ]first|work remotely|working remotely|remote working|remote (role|position|job|opportunity|within|in|from|across)|(?:role|position|job) is remote|work from home|home[- ]based|telecommut\w*|distributed (team|company|workforce)|anywhere in the world|virtual position)\b/i;
/**
 * Remote evidence must be explicit: ATS flag, "remote" in title/location/type,
 * or a strong remote phrase in the description. A bare "remote" mention in a
 * long description (perks, "remote collaboration tools") let city office
 * roles onto the board — e.g. hundreds of Brex/Affirm city listings.
 */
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

// 90 days: a role still published on the employer's board is still open
// (re-fetch confirms it; 7-day stale archive retires closed roles). The
// old 30-day ingest cutoff hid every older-but-open remote role.
const MAX_AGE_DAYS = 90;
function isFresh(postedAt) {
  if (!postedAt) return true; // Unknown date -> treated as new (as before).
  const t = Date.parse(postedAt);
  if (Number.isNaN(t)) return true;
  const ageMs = Date.now() - t;
  // Allow a day of clock skew, but a posting dated well in the future is a
  // bad feed date, not a fresh job.
  return ageMs >= -24 * 60 * 60 * 1000 && ageMs <= MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

/** Publishable = working link + readable content (>=200 chars, >=40 words) + fresh. */
function isPublishable(j) {
  const url = typeof j.url === "string" ? j.url.trim() : "";
  const hasLink = /^https?:\/\//i.test(url) || /^mailto:/i.test(url);
  const desc = typeof j.description === "string" ? j.description.trim() : "";
  const words = desc.split(/\s+/).filter(Boolean).length;
  return hasLink && desc.length >= 200 && words >= 40 && isFresh(j.posted_at);
}

const INSERT_SQL = `INSERT OR IGNORE INTO jobs
  (id, title, company, location, job_type, category, description,
   clean_description, apply_url, url, source, external_id, posted_at, salary,
   tags, company_logo, is_remote, listing_type, slug, created_at, updated_at,
   board_id, canonical_url, canonical_url_hash, fingerprint, last_seen_at,
   apply_variants, salary_min_usd, salary_max_usd, seniority, employment_norm)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'job', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function insertStatement(db, job, nowIso, slug) {
  const id = crypto.randomUUID();
  const ff = jobFilterFields(job);
  const stmt = db.prepare(INSERT_SQL).bind(
    id,
    String(job.title).trim(),
    String(job.company).trim(),
    job.location || null,
    job.job_type || null,
    job.category || "jobs",
    job.description || null,
    null, // clean_description: readers fall back to description; storing
          // a second copy doubled D1 storage at scale
    job.url,
    job.url,
    job.source,
    job.external_id,
    job.posted_at || null,
    job.salary || null,
    Array.isArray(job.tags) && job.tags.length ? JSON.stringify(job.tags) : null,
    job.company_logo || null,
    slug,
    nowIso,
    nowIso,
    job.board_id || null,
    job.canonical_url || null,
    job.canonical_url_hash || null,
    job.fingerprint || null,
    nowIso,
    job.apply_variants?.length ? JSON.stringify(job.apply_variants) : null,
    ff.salary_min_usd, ff.salary_max_usd, ff.seniority, ff.employment_norm
  );
  return { stmt, id, slug };
}

const ADAPTER_DEPS = () => ({ timedFetch, htmlToText, strOrNull, isoOrNull, logo: atsCompanyLogo });

async function fetchBoardJobs(board, db) {
  const c = { name: board.name, slug: board.slug };
  switch (board.source) {
    case "greenhouse": return fetchGreenhouseBoards([c]);
    case "lever": return fetchLeverBoards([c]);
    case "ashby": return fetchAshbyBoards([c]);
    case "breezy": return fetchBreezyBoards([c], db);
    default: {
      const fn = NEW_ATS_FETCHERS[board.source];
      if (!fn) throw new Error(`No adapter for ${board.source}`);
      return fn(board, ADAPTER_DEPS());
    }
  }
}

let registrySchemaReady=null;
/** Self-heal registry schema (migration 0013) so deploy order cannot break fetch.
 * Memoized per isolate: ~12 DDL statements per slice x 16 slices/hour was
 * pure waste once the schema exists (2026-12-29 cost audit). */
function ensureRegistrySchema(db) {
  if(!registrySchemaReady)registrySchemaReady=ensureRegistrySchemaOnce(db).catch(e=>{registrySchemaReady=null;throw e});
  return registrySchemaReady;
}
async function ensureRegistrySchemaOnce(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS ats_boards (
    id TEXT PRIMARY KEY, source TEXT NOT NULL, slug TEXT NOT NULL,
    company_name TEXT NOT NULL, host TEXT,
    status TEXT NOT NULL DEFAULT 'active', tier TEXT NOT NULL DEFAULT 'B',
    fetch_interval_minutes INTEGER NOT NULL DEFAULT 720,
    next_fetch_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_attempt_at TEXT, last_success_at TEXT, last_http_status INTEGER,
    last_error TEXT, consecutive_failures INTEGER NOT NULL DEFAULT 0,
    jobs_seen_last INTEGER, remote_jobs_last INTEGER, inserted_last INTEGER,
    discovered_via TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (source, slug))`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS ats_boards_due ON ats_boards (status, next_fetch_at, tier)").run();
  for (const col of ["board_id TEXT", "canonical_url TEXT", "canonical_url_hash TEXT", "fingerprint TEXT", "last_seen_at TEXT", "apply_variants TEXT", "salary_min_usd INTEGER", "salary_max_usd INTEGER", "seniority TEXT", "employment_norm TEXT"]) {
    try { await db.prepare(`ALTER TABLE jobs ADD COLUMN ${col}`).run(); } catch { /* exists */ }
  }
  await db.prepare("CREATE INDEX IF NOT EXISTS jobs_board_last_seen ON jobs (board_id, archived_at, last_seen_at)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS jobs_fingerprint ON jobs (fingerprint)").run();
  await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS jobs_canonical_url_unique
    ON jobs (canonical_url_hash) WHERE canonical_url_hash IS NOT NULL`).run();
  await db.prepare("CREATE INDEX IF NOT EXISTS jobs_company_title ON jobs (archived_at, company, title)").run();
}

/** Bounded duplicate-collapse + cap pass; never breaks the calling task. */
async function collapsePass(db, maxGroups) {
  try {
    try { await db.prepare("ALTER TABLE jobs ADD COLUMN apply_variants TEXT").run(); } catch { /* exists */ }
    await ensureClosedColumn(db);
    const nowIso = new Date().toISOString();
    const collapsed = await collapseExisting(db, { maxGroups, nowIso });
    // If the group bound was hit, duplicates remain: skip caps this
    // pass so a board like Bjakcareer is collapsed, not cap-archived
    // while its duplicate groups are still being merged.
    const capped = collapsed.groups_checked >= maxGroups
      ? { archived: 0, goneUrls: [], cappedCompanies: [], skipped: "duplicates remain" }
      : await capExisting(db, { nowIso });
    const urls = [...collapsed.goneUrls, ...capped.goneUrls, ...collapsed.keeperUrls];
    const indexnow = urls.length ? await submitIndexNow(urls) : [];
    if (collapsed.archived || capped.archived) {
      console.log(`Collapse pass: ${collapsed.merged_groups} groups merged, ${collapsed.archived} duplicates archived, ${capped.archived} over-cap archived`, JSON.stringify(capped.cappedCompanies));
    }
    return {
      merged_groups: collapsed.merged_groups, duplicates_archived: collapsed.archived,
      over_cap_archived: capped.archived, capped_companies: capped.cappedCompanies, indexnow,
    };
  } catch (e) {
    console.warn("Collapse pass failed:", e?.message || e);
    return { error: e?.message || String(e) };
  }
}

async function fetchSlice(env, sliceIndex) {
  fetchSubrequests = 0;
  const db = env.DB;
  const indexRow = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'jobs_source_external_id_unique'")
    .first();
  if (!indexRow) {
    throw new Error("Dedupe index jobs_source_external_id_unique missing — apply migrations/0002_phase2.sql to eplicant-db before fetching");
  }
  await ensureRegistrySchema(db);
  await ensureClosedColumn(db);
  const seed = await seedRegistry(db);
  const boards = await claimDueBoards(db, 150);
  // Previous fetch sizes (claimed with the boards) guard removal-closing
  // against truncated feeds.
  const prevSeenByBoard = new Map(boards.map((b) => [b.id, b.jobs_seen_last]));
  const nowIso = new Date().toISOString();
  let fetched = 0, processed = 0, inserted = 0, skipped = 0, boardsOk = 0, boardsFailed = 0, closedRemoved = 0;
  const closedUrls = [];
  const newJobUrls = [];
  const perSource = {};
  const seenCanonical = new Set();
  const seenFingerprint = new Set();

  const publish = async (board, jobs) => {
    fetched += jobs.length;
    const remote = jobs
      .filter((j) => {
        if (NOT_REMOTE_RE.test(`${j.title ?? ""} ${j.location ?? ""}`)) return false;
        if (j.workplace_type && NOT_REMOTE_RE.test(j.workplace_type)) return false;
        if (isOfficeRequired(j)) return false;
        return hasRemoteEvidence(j);
      })
      .map((j) => {
        // Routine worldwide-label check (2026-12-26 audit): a worldwide
        // ATS location is downgraded when the posting text/title clearly
        // restricts residence. Markup-only contradictions never downgrade
        // here; scripts/audit-worldwide-jobs.mjs flags those for re-read.
        if (isWorldwideLocation(j.location)) {
          const c = classifyWorldwide({
            location: j.location, title: j.title,
            description: j.clean_description || j.description,
            markupCountries: null,
          });
          if (c.verdict === "downgrade") {
            console.log(`Worldwide downgrade ${board.id} "${j.title}": ${j.location} -> ${c.correctedLocation} (${c.reason})`);
            j = { ...j, location: c.correctedLocation };
          }
        }
        return { ...j, is_remote: true, listing_type: "job", board_id: board.id };
      });

    // Collapse per-country duplicates into one listing carrying all
    // eligibility labels + direct apply links, then cap staffing /
    // aggregator boards (newest first) so they cannot dominate.
    const collapsedJobs = collapseJobs(remote.filter(isPublishable));
    const { kept: cappedJobs, capped: cappedCount } = capJobs(collapsedJobs, board);
    const publishable = [];
    for (const j of cappedJobs) {
      const key = `${j.source}\u0000${j.external_id}`;
      const canon = canonicalUrl(j.url);
      const fp = jobFingerprint(j);
      if (seenCanonical.has(key) || (canon && seenCanonical.has(canon)) || seenFingerprint.has(fp)) continue;
      seenCanonical.add(key);
      for (const vid of j.variant_external_ids || []) seenCanonical.add(`${j.source}\u0000${vid}`);
      if (canon) seenCanonical.add(canon);
      seenFingerprint.add(fp);
      j.canonical_url = canon;
      j.canonical_url_hash = canon ? await sha256Hex(canon) : null;
      j.fingerprint = fp;
      publishable.push(j);
    }

    const stats = perSource[board.source] ??= { boards: 0, fetched: 0, remote: 0, publishable: 0, inserted: 0 };
    stats.boards++; stats.fetched += jobs.length; stats.remote += remote.length; stats.publishable += publishable.length;
    stats.collapsed = (stats.collapsed || 0) + collapsedJobs.reduce((n, j) => n + (j.collapsed_count ? j.collapsed_count - 1 : 0), 0);
    stats.capped = (stats.capped || 0) + cappedCount;
    let boardInserted = 0;
    processed += publishable.length;
    // Cost audit 2026-12-29: most publishable jobs on a re-fetch are
    // already in D1 unchanged. One indexed read per 90 ids (reads are
    // ~1000x cheaper than writes) lets us skip the INSERT OR IGNORE
    // attempt, the kept-row UPDATE and the company upsert for those
    // rows entirely. New jobs, changed location/variants, archived
    // rows (un-archive) and last_seen older than a day still write
    // exactly as before; the remote gate is untouched.
    const known = new Map();
    let lookupOk = true;
    try {
      for (let i = 0; i < publishable.length; i += 90) {
        const chunk = publishable.slice(i, i + 90);
        const ph = chunk.map(() => "?").join(",");
        const { results } = await db.prepare(
          `SELECT external_id, location, apply_variants, archived_at, closed_at,
                  board_id, last_seen_at
           FROM jobs WHERE source = ? AND external_id IN (${ph})`
        ).bind(board.source, ...chunk.map((j) => j.external_id)).all();
        for (const r of results) known.set(String(r.external_id), r);
      }
    } catch (e) {
      // Lookup failure must never lose jobs: fall back to attempting
      // every insert/refresh, as before this audit.
      console.warn("known-job lookup failed, writing all:", e?.message || e);
      known.clear(); lookupOk = false;
    }
    const fresh = publishable.filter((j) => !known.has(String(j.external_id)));
    // Cost audit 2026-12-30 ($57.61 metered): last_seen only feeds the
    // 7-day stale-archive rule, and the slowest board tier refetches
    // every 48h, so refreshing at 72h (was 24h) still lands well inside
    // 7 days while cutting kept-row UPDATEs (each rewrites ~18 index
    // rows on jobs) by roughly two thirds.
    const staleCutoff = Date.parse(nowIso) - 72 * 60 * 60 * 1000;
    const refresh = publishable.filter((j) => {
      if (!lookupOk) return true;
      const r = known.get(String(j.external_id));
      if (!r) return false;
      const variants = j.apply_variants?.length ? JSON.stringify(j.apply_variants) : null;
      return (r.location ?? null) !== (j.location || null)
        || (r.apply_variants ?? null) !== variants
        || r.archived_at !== null || r.closed_at !== null || r.board_id === null
        || !r.last_seen_at || Date.parse(r.last_seen_at) < staleCutoff;
    });
    // Companies are remembered when their first job is inserted (and by
    // the daily sync); known jobs need no company rewrite per fetch.
    await rememberCompanies(db, fresh.map(j=>({company:j.company,company_logo:j.company_logo,last_seen_at:nowIso})));

    for (let i = 0; i < fresh.length; i += INSERT_BATCH) {
      const batch = fresh.slice(i, i + INSERT_BATCH);
      const slugs = await resolveJobSlugs(db, batch);
      const rows = batch.map((j, idx) => insertStatement(db, j, nowIso, slugs[idx]));
      try {
        const results = await db.batch(rows.map((r) => r.stmt));
        results.forEach((r, idx) => {
          if ((r?.meta?.changes ?? 0) > 0) {
            inserted++; boardInserted++; stats.inserted++;
            newJobUrls.push(jobUrl(rows[idx]));
          }
        });
      } catch (e) {
        console.error(`Insert batch error (${board.id}), retrying singly:`, e?.message || e);
        for (const row of rows) {
          try {
            const r = await row.stmt.run();
            if ((r?.meta?.changes ?? 0) > 0) {
              inserted++; boardInserted++; stats.inserted++;
              newJobUrls.push(jobUrl(row));
            }
          } catch (err) { skipped++; console.error(`Insert error (${board.id}):`, err?.message || err); }
        }
      }
    }
    // Refresh kept rows that actually changed: merged eligibility
    // labels / apply variants, un-archive a listing the board still
    // publishes, or last_seen past a day. updated_at only moves on a
    // real change, so sitemap lastmod stays honest.
    for (let i = 0; i < refresh.length; i += INSERT_BATCH) {
      const batch = refresh.slice(i, i + INSERT_BATCH);
      try {
        await db.batch(batch.map((j) => {
          const variants = j.apply_variants?.length ? JSON.stringify(j.apply_variants) : null;
          return db.prepare(
            `UPDATE jobs SET location = ?, apply_variants = ?, archived_at = NULL, closed_at = NULL,
               last_seen_at = ?, board_id = COALESCE(board_id, ?),
               updated_at = CASE WHEN location IS NOT ? OR apply_variants IS NOT ?
                                  OR archived_at IS NOT NULL
                                 THEN ? ELSE updated_at END
             WHERE source = ? AND external_id = ?`
          ).bind(j.location || null, variants,
            nowIso, board.id, j.location || null, variants, nowIso,
            board.source, j.external_id);
        }));
      } catch (e) { console.warn("kept-row refresh failed:", e?.message || e); }
    }
    // Archive live duplicate variant rows (featured rows are left for
    // the DB collapse pass, which prefers them as keeper). Only rows
    // still live are updated; already-archived variants are not
    // rewritten on every fetch.
    const variantIds = publishable.flatMap((j) => j.variant_external_ids || []);
    for (let k = 0; k < variantIds.length; k += 50) {
      const chunk = variantIds.slice(k, k + 50);
      const placeholders = chunk.map(() => "?").join(",");
      try {
        const { results: closing } = await db.prepare(
          `SELECT slug, id FROM jobs
           WHERE source = ? AND is_featured = 0 AND archived_at IS NULL
             AND external_id IN (${placeholders})`
        ).bind(board.source, ...chunk).all();
        if (closing.length) {
          const ids = closing.map((r) => r.id);
          await db.prepare(
            `UPDATE jobs SET archived_at = ?, closed_at = ?, last_seen_at = ?, updated_at = ?
             WHERE archived_at IS NULL AND id IN (${ids.map(() => "?").join(",")})`
          ).bind(nowIso, nowIso, nowIso, nowIso, ...ids).run();
          // IndexNow: these URLs now serve the bannered Closed page.
          closedUrls.push(...closing.map((r) => `https://eplicant.com/job/${r.slug || r.id}`));
        }
      } catch (e) { console.warn("variant archive failed:", e?.message || e); }
    }
    // Employer removed it from the source board -> mark closed now
    // (kept 20 days bannered Closed, then 410 + cleanup deletes). Raw fetched ids are the
    // seen set, so filtered-out-but-still-listed jobs stay live.
    let closed = 0;
    try {
      const seenIds = jobs.map((j) => j.external_id).filter((x) => x != null);
      const fullBoard = ["greenhouse", "lever", "ashby", "breezy"].includes(board.source);
      const r = await markRemovedBoardJobsClosed(db, {
        boardId: board.id, seenExternalIds: seenIds, seenCount: jobs.length,
        previousSeenCount: prevSeenByBoard.get(board.id) ?? null, nowIso,
        // Capped remote-only adapter slices (25-50) can push a live
        // job out of view; require 24h unseen before closing those.
        immediate: fullBoard || jobs.length < 25,
        absentCutoffIso: new Date(Date.parse(nowIso) - 24 * 60 * 60 * 1000).toISOString(),
      });
      closed = r.closed;
      if (r.skipped) console.log(`Removal-close skipped ${board.id}: ${r.skipped}`);
      if (closed) {
        closedRemoved += closed;
        closedUrls.push(...r.slugs.map((slug) => `https://eplicant.com/job/${slug}`));
        console.log(`Closed ${closed} removed jobs on ${board.id}`);
      }
    } catch (e) { console.warn(`removal-close failed ${board.id}:`, e?.message || e); }
    return { seen: jobs.length, remote: remote.length, inserted: boardInserted, closed };
  };

  // Per-source concurrency cap = per-host politeness (each ATS is one host,
  // except subdomain ATSs where it still bounds total vendor load).
  const semaphores = new Map();
  const withSourceLimit = async (source, fn) => {
    const sem = semaphores.get(source) ?? { active: 0, queue: [] };
    semaphores.set(source, sem);
    if (sem.active >= 4) await new Promise((r) => sem.queue.push(r));
    sem.active++;
    try { return await fn(); }
    finally { sem.active--; sem.queue.shift()?.(); }
  };

  console.log(`Fetching slice ${sliceIndex + 1}/${SLICES}: ${boards.length} due boards (registry ${ALL_BOARDS.length}, seeded ${seed.seeded})`);
  // Board results batched (flushed every 50) instead of one D1 round
  // trip per board; claim already pushed next_fetch_at, so a lost
  // flush only delays tier/backoff bookkeeping to the next interval.
  const resultStmts = [];
  const flushResults = async () => {
    if (!resultStmts.length) return;
    const stmts = resultStmts.splice(0, resultStmts.length);
    try { await db.batch(stmts); }
    catch (e) { console.warn("board result batch failed:", e?.message || e); }
  };
  await mapLimit(boards, 10, async (board) => {
    try {
      const jobs = await withSourceLimit(board.source, () => fetchBoardJobs(board, db));
      const stats = await publish(board, jobs);
      boardsOk++;
      resultStmts.push(boardResultStatement(db, board, { ok: true, seen: stats.seen, remote: stats.remote, inserted: stats.inserted }));
    } catch (e) {
      boardsFailed++;
      console.log(`Board failed ${board.id}: ${e?.message || e}`);
      resultStmts.push(boardResultStatement(db, board, { ok: false, error: e?.message || String(e) }));
    }
    if (resultStmts.length >= 50) await flushResults();
    return [];
  });
  await flushResults();
  console.log(`Done: ${inserted} new, ${processed} processed, ${skipped} skipped (of ${fetched} fetched, ${boardsOk} boards ok, ${boardsFailed} failed)`);

  // Cost audit 2026-12-30: collapse was running in all 16 hourly
  // slices plus after every Buffer post; duplicates do not need
  // 52 passes/day. Once per hourly fetch (slice 0) + daily archive
  // pass is enough; publish() already collapses within a board.
  const collapse = sliceIndex === 0 ? await collapsePass(db, 200) : { skipped: "hourly slice 0 only" };
  let indexnow = [];
  if (newJobUrls.length || closedUrls.length) {
    indexnow = await submitIndexNow([...newJobUrls.slice(0, 1000), ...closedUrls.slice(0, 1000), "https://eplicant.com/remote-jobs"]);
  }
  return {
    success: true, task: "fetch", slice: sliceIndex, collapse,
    boards_claimed: boards.length, boards_ok: boardsOk, boards_failed: boardsFailed,
    registry_boards: ALL_BOARDS.length, seeded: seed.seeded,
    fetched, per_source: perSource, processed, inserted,
    new_urls: newJobUrls.length, closed_removed: closedRemoved, skipped, fetch_subrequests: fetchSubrequests, indexnow,
  };
}

// ---------------------------------------------------------------------------
// archive task (port of archive-expired-listings)
// ---------------------------------------------------------------------------

async function archiveExpired(env) {
  const db = env.DB;
  await backfillClosedAt(db);
  await syncCompaniesFromJobs(db);
  const nowIso = new Date().toISOString();

  // 1. Mark listings whose deadline has passed CLOSED (kept 20 days,
  // then cleanup deletes). date() normalizes both "2026-12-01" and
  // full ISO timestamps stored in apply_before_date.
  const { results: archived } = await db
    .prepare(
      `UPDATE jobs SET archived_at = ?, closed_at = ?, updated_at = ?
       WHERE archived_at IS NULL
         AND apply_before_date IS NOT NULL
         AND date(apply_before_date) < date(?)
       RETURNING id, slug`
    )
    .bind(nowIso, nowIso, nowIso, nowIso)
    .all();

  // 1b. Remote-only board: archive live listings that actually need office
  // days (hybrid / on-site / "2 days a week in our office"). Keyset paging
  // keeps memory bounded however large the table grows.
  const nonRemote = [];
  let lastId = "";
  for (;;) {
    const { results: batch } = await db
      .prepare(
        `SELECT id, slug, title, location, description, clean_description, source
         FROM jobs
         WHERE archived_at IS NULL AND id > ?
         ORDER BY id ASC
         LIMIT 500`
      )
      .bind(lastId)
      .all();
    if (!batch.length) break;
    lastId = batch[batch.length - 1].id;
    for (const j of batch) {
      const reason = officeRequiredReason(j);
      // Also archive feed rows with no explicit remote evidence (city office
      // roles that slipped in via a bare "remote" description mention).
      // User submissions are exempt: the poster attested fully-remote.
      const noEvidence = j.source !== "user_submission" &&
        !hasRemoteEvidence({ ...j, description: j.clean_description || j.description });
      if (reason || noEvidence) {
        nonRemote.push({ id: j.id, slug: j.slug });
        console.log(`not remote: ${j.slug} — "${(reason || "no explicit remote evidence").slice(0, 120)}"`);
      }
    }
    if (batch.length < 500) break;
  }

  let archivedNotRemote = 0;
  for (let i = 0; i < nonRemote.length; i += 50) {
    const chunk = nonRemote.slice(i, i + 50);
    const placeholders = chunk.map(() => "?").join(",");
    const r = await db
      .prepare(
        `UPDATE jobs SET archived_at = ?, closed_at = ?, updated_at = ?
         WHERE archived_at IS NULL AND id IN (${placeholders})`
      )
      .bind(nowIso, nowIso, nowIso, ...chunk.map((j) => j.id))
      .run();
    archivedNotRemote += r?.meta?.changes ?? 0;
  }
  if (nonRemote.length) {
    console.log(`Archived ${archivedNotRemote} listings that require office attendance`);
  }

  // Stale jobs: not seen on their board for 7+ days (board failing or
  // dead, so removal was never confirmed by a fetch), plus legacy
  // pre-registry rows with no board that have not been seen/touched in
  // 7+ days. Marked closed here; deleted after the 20-day retention.
  // User submissions and currently-featured rows are exempt.
  let archivedStale = [];
  try {
    const { results } = await db.prepare(
      `UPDATE jobs SET archived_at = ?, closed_at = ?, updated_at = ?
       WHERE archived_at IS NULL
         AND (source IS NULL OR source <> 'user_submission')
         AND NOT (is_featured = 1 AND (featured_until IS NULL OR datetime(featured_until) >= datetime(?)))
         AND ((board_id IS NOT NULL AND last_seen_at IS NOT NULL
               AND datetime(last_seen_at) < datetime(?, '-7 days'))
              OR (board_id IS NULL
               AND datetime(COALESCE(last_seen_at, updated_at, created_at)) < datetime(?, '-7 days')))
       RETURNING id, slug`
    ).bind(nowIso, nowIso, nowIso, nowIso, nowIso, nowIso).all();
    archivedStale = results;
  } catch (e) { console.warn("stale close skipped:", e?.message || e); }

  // Collapse per-country duplicates + cap staffing/aggregator boards
  // (full pass daily; bounded passes also run in fetch/Buffer cycles).
  const collapse = await collapsePass(db, 500);

  // Closed URLs now serve the bannered Closed page (noindex, out of
  // sitemap): tell IndexNow so Bing recrawls and drops them as open roles.
  const goneUrls = [...archived, ...nonRemote, ...archivedStale].map(jobUrl);
  const indexnow = goneUrls.length ? await submitIndexNow(goneUrls) : [];

  // 2. Clear is_featured when featured_until has passed.
  const { results: unfeatured } = await db
    .prepare(
      `UPDATE jobs SET is_featured = 0, updated_at = ?
       WHERE is_featured = 1
         AND featured_until IS NOT NULL
         AND datetime(featured_until) < datetime(?)
       RETURNING id`
    )
    .bind(nowIso, nowIso)
    .all();

  return {
    success: true,
    task: "archive",
    archived: archived.length,
    closed_deadline: archived.length,
    archived_not_remote: archivedNotRemote,
    archived_stale: archivedStale.length,
    closed_stale: archivedStale.length,
    retention_days: CLOSED_RETENTION_DAYS,
    collapse,
    unfeatured: unfeatured.length,
    indexnow,
  };
}

// ---------------------------------------------------------------------------
// cleanup task (port of cleanup-old-listings)
// ---------------------------------------------------------------------------


async function cleanupOld(env) {
  const db = env.DB;
  // No syncCompaniesFromJobs here: archive task already syncs daily;
  // running the full company upsert twice a day was pure waste.
  const nowIso = new Date().toISOString();
  // Archive/delete step of the lifecycle: only jobs marked closed at
  // least CLOSED_RETENTION_DAYS (5) ago are deleted. Live jobs are
  // never deleted by age/posted date any more — a job still on its
  // employer's board stays live however old the posting is, and a
  // removed/expired job gets its full 5 closed days first.
  const { deleted, slugs } = await deleteClosedJobs(db, { nowIso });
  console.log(`Deleted ${deleted} jobs closed ${CLOSED_RETENTION_DAYS}+ days ago (now ${nowIso})`);
  const goneUrls = slugs.map((slug) => `https://eplicant.com/job/${slug}`);
  const indexnow = goneUrls.length ? await submitIndexNow(goneUrls) : [];
  return {
    success: true,
    task: "cleanup",
    deleted,
    deleted_closed_20d: deleted,
    retention_days: CLOSED_RETENTION_DAYS,
    indexnow,
  };
}

// ---------------------------------------------------------------------------
// Run logging (best-effort; never breaks the task it records)
// ---------------------------------------------------------------------------

async function logRun(env, entry) {
  if (!env.DB) return;
  for (let attempt = 0; attempt < 4; attempt++) {
  try {
    await env.DB.prepare(
      `INSERT INTO automation_runs
         (id, task, slice, status, started_at, finished_at, duration_ms, summary, error)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        entry.task,
        entry.slice ?? null,
        entry.status,
        entry.startedAt,
        entry.finishedAt,
        entry.durationMs,
        entry.summary ? JSON.stringify(entry.summary).slice(0, 8000) : null,
        entry.error ? String(entry.error).slice(0, 1000) : null
      )
      .run();
    return;
  } catch (e) {
    // D1 overload ate the run log itself on 2026-12-29/30 (health kept
    // showing the last logged run for a day): retry with backoff.
    if (/overloaded|database is locked|too many resources/i.test(String(e?.message || e)) && attempt < 3) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      continue;
    }
    // Table may not exist yet (migration 0002 not applied) — logging is
    // best-effort and must never fail the actual automation.
    console.warn("automation_runs log failed:", e?.message || e);
    return;
  }
  }
}

async function runTask(env, task, sliceIndex, options = {}) {
  const startedAt = new Date();
  try {
    let result;
    if (task === "fetch") result = await fetchSlice(env, sliceIndex);
    else if (task === "archive") result = await archiveExpired(env);
    else if (task === "cleanup") result = await cleanupOld(env);
    else if (task === "daily-digest") result = await runDailyDigest(env);
    else if (task === "primary-flags") result = await maintainPrimaryFlags(env.DB, { maxBatches: 20 });
    else if (task === "buffer") {
      // Post FIRST, collapse after (best-effort). Previously the heavy
      // collapsePass (GROUP BY over all live jobs + description
      // similarity) ran before posting, so a slow/overloaded D1 could
      // fail or time out the whole run and LinkedIn got nothing that
      // slot (gap after 10:45 WAT, 2026-12-29). Selection SQL already
      // dedupes same company+title sent in the last 7 days, so posting
      // first cannot duplicate a variant.
      result = await postNextJobToBuffer(env, options);
      let collapse = null;
      if (!options.dryRun) {
        try {
          collapse = { skipped: "collapse runs hourly in fetch slice 0 + daily archive (cost audit 2026-12-30)" };
        } catch (e) {
          collapse = { error: e?.message || String(e) };
          console.warn("collapsePass after Buffer post failed (non-fatal):", collapse.error);
        }
      }
      result = { ...result, collapse };
    }
    else throw new Error(`Unknown task: ${task}`);
    const finishedAt = new Date();
    await logRun(env, {
      task,
      slice: task === "fetch" ? sliceIndex : null,
      status: "ok",
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt - startedAt,
      summary: result,
    });
    return result;
  } catch (e) {
    const finishedAt = new Date();
    await logRun(env, {
      task,
      slice: task === "fetch" ? sliceIndex : null,
      status: "error",
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt - startedAt,
      error: e?.message || String(e),
    });
    throw e;
  }
}

// ---------------------------------------------------------------------------
// Auth: Bearer CRON_SECRET or CRON_TOKEN, timing-safe, fail closed
// ---------------------------------------------------------------------------

async function sha256Bytes(text) {
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
  );
}

/** Constant-time compare of two equal-length byte arrays (hashes). */
function timingSafeEqual(a, b) {
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function isAuthorized(request, env) {
  const configured = [env.CRON_SECRET, env.CRON_TOKEN].filter(
    (v) => typeof v === "string" && v.length > 0
  );
  if (!configured.length) return { ok: false, status: 503, error: "Cron secret not configured" };

  const header = request.headers.get("Authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return { ok: false, status: 401, error: "Unauthorized" };

  // Compare SHA-256 digests so neither length nor prefix leaks via timing.
  const candidate = await sha256Bytes(match[1].trim());
  let ok = false;
  for (const secret of configured) {
    if (timingSafeEqual(candidate, await sha256Bytes(secret))) ok = true;
  }
  return ok ? { ok: true } : { ok: false, status: 401, error: "Unauthorized" };
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------

const CHAIN_RUN_RE = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Self-call one fetch slice in a fresh invocation (own subrequest budget)
 * via the SELF service binding. The hostname is inert for service bindings;
 * only path/headers reach this Worker. Auth is the same Bearer secret the
 * public /run endpoint requires. Returns the slice result.
 */
async function callFetchSlice(env, sliceIndex, runId) {
  if (!env.SELF || typeof env.SELF.fetch !== "function") {
    throw new Error("SELF service binding missing — cannot chain fetch slices");
  }
  const secret = env.CRON_SECRET || env.CRON_TOKEN;
  if (!secret) throw new Error("Cron secret not configured — cannot chain fetch slices");
  const url =
    `https://eplicant-cron.internal/run?task=fetch&slice=${sliceIndex}` +
    `&chain=1&run=${encodeURIComponent(runId)}`;
  const res = await env.SELF.fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}` },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(`Chained slice ${sliceIndex} failed: HTTP ${res.status} ${body?.error || ""}`.trim());
  }
  return body;
}

/**
 * Run every fetch slice sequentially, awaiting each SELF invocation.
 * The previous design chained via ctx.waitUntil after responding; nested
 * waitUntil lifetimes expired mid-chain, so only slices 0-1 ever populated
 * D1 (43 companies instead of ~184). Awaiting each slice in the scheduled
 * invocation keeps the chain alive; each slice still gets a fresh
 * invocation/subrequest budget via the SELF binding. One slice failing
 * must not skip the rest.
 */
async function runAllFetchSlices(env, runId) {
  const slices = [];
  let inserted = 0;
  for (let i = 0; i < SLICES; i++) {
    try {
      const r = await callFetchSlice(env, i, runId);
      slices.push({ slice: i, success: true, inserted: r.inserted ?? 0, fetched: r.fetched ?? 0 });
      inserted += r.inserted ?? 0;
    } catch (e) {
      console.error(`Fetch slice ${i} failed (continuing):`, e?.message || e);
      slices.push({ slice: i, success: false, error: e?.message || String(e) });
    }
  }
  return { success: slices.some((x) => x.success), task: "fetch", chain_run: runId, inserted, slices };
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (path === "/" || path === "/health") {
      if (request.method !== "GET" && request.method !== "HEAD") {
        return json({ error: "Method not allowed" }, 405);
      }
      let db = "not configured";
      if (env.DB) {
        try {
          await env.DB.prepare("SELECT 1 AS ok").first();
          db = "ok";
        } catch (e) {
          // Public endpoint: log the detail, return only a generic status.
          console.error("Health DB check failed:", e?.message || e);
          db = "error";
        }
      }
      let buffer = null;
      if (env.DB && db === "ok") {
        try {
          const lastRun = await env.DB.prepare("SELECT status, started_at, finished_at, error, summary FROM automation_runs WHERE task='buffer' ORDER BY started_at DESC LIMIT 1").first();
          const lastSent = await env.DB.prepare("SELECT posted_at, external_post_id FROM job_social_posts WHERE platform='linkedin' AND status='sent' ORDER BY posted_at DESC LIMIT 1").first();
          const lastFailed = await env.DB.prepare("SELECT updated_at, attempts, error FROM job_social_posts WHERE platform='linkedin' AND status='failed' ORDER BY updated_at DESC LIMIT 1").first();
          const counts = await env.DB.prepare("SELECT status, COUNT(*) c FROM job_social_posts WHERE platform='linkedin' AND updated_at >= datetime('now','-1 day') GROUP BY status").all();
          buffer = { token_configured: !!env.BUFFER_ACCESS_TOKEN, last_run: lastRun, last_sent: lastSent, last_failed: lastFailed, last_24h: counts.results };
        } catch(e) { buffer = { error: String(e?.message||e).slice(0,300) }; }
      }
      const ok = db === "ok";
      return json(
        {
          ok,
          service: "eplicant-cron",
          db,
          time: new Date().toISOString(),
          tasks: ["fetch", "archive", "cleanup", "buffer", "daily-digest", "all"],
          crons: ["0 * * * *", "17 3 * * *", "12,52 0,2,4,6,8,10,12,14,16,18,20,22 * * *", "32 1,3,5,7,9,11,13,15,17,19,21,23 * * *", "0 12 * * *"],
          // Deploy marker: bump when Buffer behaviour changes so the
          // live Worker version can be verified from /health.
          buffer_version: "2026-12-30-buffer-candidate-cache-d1-retry",
          buffer,
        },
        ok ? 200 : 503
      );
    }

    if (path === "/run") {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      if (!env.DB) return json({ error: "Database not configured" }, 503);

      const auth = await isAuthorized(request, env);
      if (!auth.ok) {
        const res = json({ error: auth.error }, auth.status);
        if (auth.status === 401) res.headers.set("WWW-Authenticate", "Bearer");
        return res;
      }

      const task = (url.searchParams.get("task") || "fetch").toLowerCase();
      if (!["fetch", "archive", "cleanup", "buffer", "daily-digest", "all"].includes(task)) {
        return json({ error: "task must be fetch, archive, cleanup, buffer, daily-digest or all" }, 400);
      }

      // No explicit slice on a fetch = start the full chain at slice 0.
      // Explicit slice + chain=1 = one link of a chain (self-call).
      // Explicit slice alone = single-slice manual run, never chains.
      const sliceParam = url.searchParams.get("slice");
      const chainParam = url.searchParams.get("chain");
      const runParam = url.searchParams.get("run");
      let sliceIndex = 0;
      let chained = false;
      let runId = null;
      if (sliceParam !== null) {
        const n = Number(sliceParam);
        if (!Number.isInteger(n) || n < 0 || n >= SLICES) {
          return json({ error: `slice must be an integer 0-${SLICES - 1}` }, 400);
        }
        sliceIndex = n;
      }
      if (chainParam !== null) {
        if (chainParam !== "1" || sliceParam === null || !CHAIN_RUN_RE.test(runParam || "")) {
          return json({ error: "chain=1 requires an explicit slice and a valid run id" }, 400);
        }
        chained = true;
        runId = runParam;
      } else if (task === "fetch" && sliceParam === null) {
        chained = true;
        runId = crypto.randomUUID();
      }

      try {
        if (task === "all") {
          const results = {};
          results.fetch = await runTask(env, "fetch", sliceIndex);
          results.archive = await runTask(env, "archive");
          results.cleanup = await runTask(env, "cleanup");
          return json({ success: true, task: "all", slice: sliceIndex, results });
        }
        if (task === "fetch" && chained && sliceParam === null) {
          return json(await runAllFetchSlices(env, runId));
        }
        const result = await runTask(env, task, sliceIndex, {
          dryRun: url.searchParams.get("dry_run") === "1",
        });
        return json(result);
      } catch (e) {
        console.error(`Task ${task} failed:`, e?.message || e);
        return json({ success: false, task, error: e?.message || String(e) }, 500);
      }
    }

    return json({ error: "Not found" }, 404);
  },

  async scheduled(event, env, _ctx) {
    try {
      const now = new Date(event.scheduledTime || Date.now());
      const isBufferSlot = (now.getUTCHours() % 2 === 0 && [12,52].includes(now.getUTCMinutes())) || (now.getUTCHours() % 2 === 1 && now.getUTCMinutes() === 32);
      console.log(`Scheduled trigger cron=${event.cron} time=${now.toISOString()} bufferSlot=${isBufferSlot}`);
      if (isBufferSlot) {
        // Newest unposted job -> Buffer/LinkedIn. Fail-closed without
        // BUFFER_ACCESS_TOKEN (runTask logs the error, nothing posts).
        await runTask(env, "buffer");
      } else if (event.cron === "0 12 * * *") {
        // Daily new-jobs email to opt-in free accounts (Plunk).
        await runTask(env, "daily-digest");
      } else if (event.cron === "17 3 * * *") {
        // Independent: an archive failure must not skip cleanup (no cron
        // retry), and vice versa. runTask already logs each run.
        for (const task of ["archive", "cleanup"]) {
          try {
            await runTask(env, task);
          } catch (e) {
            console.error(`Scheduled ${task} failed:`, e?.message || e);
          }
        }
        try {
          const pf = await maintainPrimaryFlags(env.DB);
          console.log(`Primary-flag maintenance (archive): demoted=${pf.demoted} promoted=${pf.promoted} written=${pf.written}`);
        } catch (e) { console.error("Primary-flag maintenance failed (non-fatal):", e?.message || e); }
      } else {
        // Safety net: if Buffer cron triggers are missing/mismatched in
        // Cloudflare, hourly fetch still posts when overdue (>50 min).
        try {
          const last = await env.DB.prepare("SELECT MAX(posted_at) p FROM job_social_posts WHERE platform='linkedin' AND status='sent'").first();
          if (!last?.p || Date.now() - Date.parse(last.p) > 50*60*1000) await runTask(env, "buffer");
        } catch(e) { console.error("Buffer overdue check failed:", e?.message||e); }
        // "0 * * * *": claim due boards across all slices sequentially.
        const runId = crypto.randomUUID();
        console.log(`Hourly fetch ${runId}: running all ${SLICES} slices sequentially`);
        const summary = await runAllFetchSlices(env, runId);
        console.log(`Fetch ${runId} done: ${summary.inserted} inserted`, JSON.stringify(summary.slices));
        // Materialised is_primary maintenance (diff-only writes, batch
        // capped): demote fresh duplicates, promote next copy after
        // archive/expiry. Non-fatal: read paths fall back to legacy SQL
        // until the column exists, and a stale flag only affects which
        // duplicate copy hubs link for up to an hour.
        try {
          const pf = await maintainPrimaryFlags(env.DB);
          console.log(`Primary-flag maintenance: demoted=${pf.demoted} promoted=${pf.promoted} written=${pf.written}`);
        } catch (e) { console.error("Primary-flag maintenance failed (non-fatal):", e?.message || e); }
        try {
          const jf = await maintainJobFilters(env.DB, { batch: 1000, maxBatches: 20 });
          console.log(`Job-filter maintenance: written=${jf.written} complete=${jf.complete}`);
        } catch (e) { console.error("Job-filter maintenance failed (non-fatal):", e?.message || e); }
      }
    } catch (e) {
      console.error(`Scheduled ${event.cron} failed:`, e?.message || e);
    }
  },
};
