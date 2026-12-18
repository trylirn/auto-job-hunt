#!/usr/bin/env node
// Discover public ATS board slugs from Common Crawl's CDX index, then verify
// each candidate against the ATS vendor's own public endpoint. Only slugs
// are extracted from Common Crawl; job data always comes from the vendor.
// No RemJobs/LinkedIn/Crunchbase scraping. Rate-limited, identifying UA.
//
// Usage:
//   node scripts/discover-ats-boards.mjs [--index CC-MAIN-2026-43]
//     [--max-records 250000] [--sources greenhouse,ashby,lever,...]
//     [--out worker/src/ats-boards.generated.js] [--validate-concurrency 16]
import { writeFile, readFile, mkdir } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { existsSync } from "node:fs";
import { GREENHOUSE_COMPANIES, LEVER_COMPANIES, ASHBY_COMPANIES, BREEZY_COMPANIES } from "../worker/src/ats-companies.js";

const UA = "EplicantBot/1.0 (+https://eplicant.com; board discovery)";
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, arr) => {
    if (a.startsWith("--")) acc.push([a.slice(2), arr[i + 1]?.startsWith("--") ? "1" : arr[i + 1] ?? "1"]);
    return acc;
  }, [])
);
const INDEX = args.index || "CC-MAIN-2026-43";
const MAX_RECORDS = Number(args["max-records"] || 250000);
const OUT = args.out || "worker/src/ats-boards.generated.js";
const CONCURRENCY = Number(args["validate-concurrency"] || 16);

// CDX url pattern -> slug extractor. Subdomain ATSs put slug in host.
const SOURCES = {
  greenhouse: { patterns: ["job-boards.greenhouse.io/*", "boards.greenhouse.io/*"], path: 0 },
  ashby: { patterns: ["jobs.ashbyhq.com/*"], path: 0 },
  lever: { patterns: ["jobs.lever.co/*", "jobs.eu.lever.co/*"], path: 0 },
  smartrecruiters: { patterns: ["jobs.smartrecruiters.com/*", "careers.smartrecruiters.com/*"], path: 0 },
  workable: { patterns: ["apply.workable.com/*"], path: 0 },
  recruitee: { patterns: ["*.recruitee.com/*"], host: true },
  personio: { patterns: ["*.jobs.personio.com/*", "*.jobs.personio.de/*"], host: true },
  teamtailor: { patterns: ["*.teamtailor.com/*"], host: true },
};
const wanted = (args.sources || Object.keys(SOURCES).join(",")).split(",").map((s) => s.trim()).filter((s) => SOURCES[s]);

const RESERVED = new Set(["www", "api", "app", "jobs", "careers", "embed", "static", "assets", "help", "support", "login", "admin", "about", "blog", "en", "de", "fr", "es", "nl", "search", "favicon.ico", "robots.txt", "sitemap.xml"]);
const SLUG_RE = /^[a-z0-9][a-z0-9._-]{1,80}$/i;

function slugFromUrl(source, rawUrl) {
  let u;
  try { u = new URL(rawUrl); } catch { return null; }
  const cfg = SOURCES[source];
  const HOSTS = {
    greenhouse: ["job-boards.greenhouse.io", "boards.greenhouse.io"],
    ashby: ["jobs.ashbyhq.com"],
    lever: ["jobs.lever.co", "jobs.eu.lever.co"],
    smartrecruiters: ["jobs.smartrecruiters.com", "careers.smartrecruiters.com"],
    workable: ["apply.workable.com"],
  };
  if (HOSTS[source] && !HOSTS[source].includes(u.hostname)) return null;
  if (source === "recruitee" && !u.hostname.endsWith(".recruitee.com")) return null;
  if (source === "teamtailor" && !u.hostname.endsWith(".teamtailor.com")) return null;
  if (source === "personio" && !/\.jobs\.personio\.(com|de)$/.test(u.hostname)) return null;
  let slug = null;
  if (cfg.host) slug = u.hostname.split(".")[0];
  else slug = u.pathname.split("/").filter(Boolean)[cfg.path] || null;
  if (source === "greenhouse" && (slug === "embed" || !slug)) slug = u.searchParams.get("for");
  if (!slug) return null;
  try { slug = decodeURIComponent(slug); } catch { return null; }
  slug = slug.toLowerCase();
  if (!SLUG_RE.test(slug) || RESERVED.has(slug)) return null;
  if (/^\d+$/.test(slug) && slug.length > 6) return null;
  return slug;
}

// Common Crawl CDX API often 504s on wildcard host queries, so use the
// published URL index directly: cluster.idx locates the compressed CDX
// shard blocks covering each ATS host's SURT prefix; range-fetch only
// those blocks (~MBs) and extract board slugs from indexed URLs.
const SURT_PREFIXES = {
  greenhouse: ["com,greenhouse,job-boards)/", "com,greenhouse,boards)/"],
  ashby: ["com,ashbyhq,jobs)/"],
  lever: ["co,lever,jobs)/", "co,lever,jobs,eu)/"],
  smartrecruiters: ["com,smartrecruiters,jobs)/", "com,smartrecruiters,careers)/"],
  workable: ["com,workable,apply)/"],
  recruitee: ["com,recruitee,"],
  personio: ["com,personio,jobs,", "de,personio,jobs,"],
  teamtailor: ["com,teamtailor,"],
};
const INDEXES = (args.indexes || INDEX).split(",").map((x) => x.trim()).filter(Boolean);
const clusterCache = new Map();
async function loadCluster(index) {
  if (clusterCache.has(index)) return clusterCache.get(index);
  const cacheFile = `/tmp/cc-cluster-${index}.idx`;
  let text;
  if (existsSync(cacheFile)) text = await readFile(cacheFile, "utf8");
  else {
    const res = await fetch(`https://data.commoncrawl.org/cc-index/collections/${index}/indexes/cluster.idx`, { headers: { "User-Agent": UA } });
    if (!res.ok) throw new Error(`cluster.idx ${index}: ${res.status}`);
    text = await res.text();
    await writeFile(cacheFile, text).catch(() => {});
  }
  const keys = [], rows = [];
  for (const line of text.split("\n")) {
    const parts = line.split("\t");
    if (parts.length < 4) continue;
    keys.push(parts[0].replace(/ \d{14}$/, ""));
    rows.push([parts[1], Number(parts[2]), Number(parts[3])]);
  }
  const out = { keys, rows };
  clusterCache.set(index, out);
  return out;
}
function bisectLeft(arr, x) { let lo = 0, hi = arr.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] < x) lo = mid + 1; else hi = mid; } return lo; }
function bisectRight(arr, x) { let lo = 0, hi = arr.length; while (lo < hi) { const mid = (lo + hi) >> 1; if (arr[mid] <= x) lo = mid + 1; else hi = mid; } return lo; }

async function discoverSlugs(source) {
  const slugs = new Set();
  for (const index of INDEXES) {
    const { keys, rows } = await loadCluster(index);
    const blocks = new Map();
    for (const pref of SURT_PREFIXES[source]) {
      const lo = Math.max(0, bisectRight(keys, pref) - 1);
      const hi = bisectLeft(keys, pref.slice(0, -1) + String.fromCharCode(pref.charCodeAt(pref.length - 1) + 1));
      for (let i = lo; i < Math.min(hi, rows.length); i++) blocks.set(rows[i].join(":"), rows[i]);
    }
    let records = 0;
    for (const [file, offset, length] of blocks.values()) {
      const res = await fetch(`https://data.commoncrawl.org/cc-index/collections/${index}/indexes/${file}`, {
        headers: { "User-Agent": UA, Range: `bytes=${offset}-${offset + length - 1}` },
      });
      if (!res.ok) { console.log(`${source} ${index} block ${file}: ${res.status}`); continue; }
      const text = gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8");
      for (const line of text.split("\n")) {
        const sp1 = line.indexOf(" "), sp2 = line.indexOf(" ", sp1 + 1);
        if (sp2 < 0) continue;
        let rec; try { rec = JSON.parse(line.slice(sp2 + 1)); } catch { continue; }
        if (rec.status !== "200") continue;
        const slug = slugFromUrl(source, rec.url || "");
        if (slug) { slugs.add(slug); records++; }
        if (records >= MAX_RECORDS) break;
      }
    }
    console.log(`${source} ${index}: ${blocks.size} blocks, ${records} records, ${slugs.size} slugs so far`);
  }
  return slugs;
}

// --- Vendor validation endpoints (public, no key) -------------------------
async function fetchJson(url, timeoutMs = 10000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: ctl.signal });
    if (!res.ok) return { status: res.status, data: null };
    const text = await res.text();
    try { return { status: res.status, data: JSON.parse(text), text }; }
    catch { return { status: res.status, data: null, text }; }
  } catch { return { status: 0, data: null }; }
  finally { clearTimeout(t); }
}

const VALIDATORS = {
  async greenhouse(slug) {
    const { status, data } = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`);
    if (!data) return null;
    const jobs = data.jobs?.length ?? 0;
    let name = null;
    if (jobs > 0) {
      const board = await fetchJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}`);
      name = board.data?.name || null;
    }
    return { jobs, name, status };
  },
  async ashby(slug) {
    const { status, data } = await fetchJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`);
    return data ? { jobs: data.jobs?.length ?? 0, name: null, status } : null;
  },
  async lever(slug) {
    let r = await fetchJson(`https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
    if (!Array.isArray(r.data)) r = await fetchJson(`https://api.eu.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
    return Array.isArray(r.data) ? { jobs: r.data.length, name: null, status: r.status } : null;
  },
  async smartrecruiters(slug) {
    const { status, data } = await fetchJson(`https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(slug)}/postings?limit=1`);
    return data && typeof data.totalFound === "number"
      ? { jobs: data.totalFound, name: data.content?.[0]?.company?.name || null, status } : null;
  },
  async workable(slug) {
    const { status, data } = await fetchJson(`https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(slug)}`);
    return data && Array.isArray(data.jobs) ? { jobs: data.jobs.length, name: data.name || null, status } : null;
  },
  async recruitee(slug) {
    const { status, data } = await fetchJson(`https://${slug}.recruitee.com/api/offers/`);
    return data && Array.isArray(data.offers) ? { jobs: data.offers.length, name: data.offers[0]?.company_name || null, status } : null;
  },
  async personio(slug) {
    for (const host of [`${slug}.jobs.personio.com`, `${slug}.jobs.personio.de`]) {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
      try {
        const res = await fetch(`https://${host}/xml?language=en`, { headers: { "User-Agent": UA }, signal: ctl.signal });
        if (res.ok) {
          const text = await res.text();
          const jobs = (text.match(/<position>/g) || []).length;
          const name = text.match(/<subcompany>([^<]+)<\/subcompany>/)?.[1]?.trim() || null;
          return { jobs, name, status: res.status, host };
        }
      } catch { /* try next host */ } finally { clearTimeout(t); }
    }
    return null;
  },
  async teamtailor(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://${slug}.teamtailor.com/jobs.rss`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return null;
      const text = await res.text();
      if (!/<rss|<feed/i.test(text)) return null;
      const jobs = (text.match(/<item>/g) || []).length;
      const name = text.match(/<channel>[\s\S]*?<title>(?:<!\[CDATA\[)?([^<\]]+)/)?.[1]?.trim() || null;
      return { jobs, name, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },
};

function prettify(slug) {
  return slug.replace(/[-_.]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
}

async function mapLimit(items, limit, fn) {
  const out = []; let cursor = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const item = items[cursor++];
      try { const r = await fn(item); if (r) out.push(r); } catch { /* skip */ }
    }
  }));
  return out;
}

const existing = new Set([
  ...GREENHOUSE_COMPANIES.map((c) => `greenhouse:${c.slug.toLowerCase()}`),
  ...LEVER_COMPANIES.map((c) => `lever:${c.slug.toLowerCase()}`),
  ...ASHBY_COMPANIES.map((c) => `ashby:${c.slug.toLowerCase()}`),
  ...BREEZY_COMPANIES.map((c) => `breezy:${c.slug.toLowerCase()}`),
]);

const boards = [];
for (const source of wanted) {
  const slugs = [...(await discoverSlugs(source))].filter((s) => !existing.has(`${source}:${s}`));
  console.log(`${source}: validating ${slugs.length} new slugs...`);
  let done = 0;
  const valid = args["no-validate"]
    ? slugs.map((slug) => ({ source, slug, name: prettify(slug), jobs: 0 }))
    : await mapLimit(slugs, CONCURRENCY, async (slug) => {
    const r = await VALIDATORS[source](slug);
    if (++done % 500 === 0) console.log(`  ${source} ${done}/${slugs.length}`);
    if (!r || r.jobs < 1) return null;
    return { source, slug, name: r.name || prettify(slug), jobs: r.jobs, ...(r.host ? { host: r.host } : {}) };
  });
  valid.sort((a, b) => b.jobs - a.jobs);
  console.log(`${source}: ${valid.length} boards, ${valid.reduce((n, b) => n + b.jobs, 0)} postings`);
  boards.push(...valid);
}

if (args.merge) {
  try {
    const { DISCOVERED_BOARDS } = await import(`../${OUT}?t=${Date.now()}`);
    const seen = new Set(boards.map((b) => `${b.source}:${b.slug}`));
    for (const b of DISCOVERED_BOARDS) if (!seen.has(`${b.source}:${b.slug}`)) boards.push({ ...b, jobs: 0 });
  } catch { /* no prior file */ }
}
boards.sort((a, b) => a.source.localeCompare(b.source) || b.jobs - a.jobs);
const header = `// Generated by scripts/discover-ats-boards.mjs from Common Crawl ${INDEX}\n// (slug discovery only; worker verifies each board against the vendor\n// public endpoint on first fetch, ${new Date().toISOString().slice(0, 10)}).\n// ${boards.length} discovered candidate boards.\n`;
await writeFile(OUT, `${header}export const DISCOVERED_BOARDS = ${JSON.stringify(boards.map(({ jobs, ...b }) => b))};\n`);
console.log(`Wrote ${boards.length} boards to ${OUT}`);
