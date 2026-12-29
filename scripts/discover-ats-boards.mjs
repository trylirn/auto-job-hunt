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
const INDEX = args.index || "CC-MAIN-2026-51";
const MAX_RECORDS = Number(args["max-records"] || 250000);
const OUT = args.out || "worker/src/ats-boards.generated.js";
const CONCURRENCY = Number(args["validate-concurrency"] || 6);
// Shared-host vendors (Rippling/Homerun/Pinpoint/iCIMS/SF/Oracle) throttle
// validation bursts from one IP: all-null runs on 2026-12-24 while single
// probes succeeded. --validate-delay-ms paces each worker between calls.
const DELAY_MS = Number(args["validate-delay-ms"] || 0);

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
  breezy: { patterns: ["*.breezy.hr/*"], host: true },
  bamboohr: { patterns: ["*.bamboohr.com/careers*"], host: true },
  pinpoint: { patterns: ["*.pinpointhq.com/*"], host: true },
  homerun: { patterns: ["*.homerun.co/*"], host: true },
  rippling: { patterns: ["ats.rippling.com/*"], path: 0 },
  // Enterprise ATS: composite slug "host~site" (see ats-adapters.js).
  oracle: { patterns: ["*.oraclecloud.com/hcmUI/CandidateExperience/*"], composite: true },
  workday: { patterns: ["*.myworkdayjobs.com/*"], composite: true },
  icims: { patterns: ["*.icims.com/jobs/*"], composite: true },
  successfactors: { patterns: ["*.jobs.hr.cloud.sap/*", "*.jobs2web.com/*"], composite: true },
  jazzhr: { patterns: ["*.applytojob.com/*"], host: true },
  paylocity: { patterns: ["recruiting.paylocity.com/recruiting/jobs/All/*"], path: 3 },
  gem: { patterns: ["jobs.gem.com/*"], path: 0 },
  adpmyjobs: { patterns: ["myjobs.adp.com/*"], path: 0 },
  comeet: { patterns: ["www.comeet.com/jobs/*", "www.comeet.co/jobs/*"], composite: true },
  // Wave 1 (2026-12-28, freehire MIT adapter notes): manatal/zohorecruit/
  // freshteam/dover/gusto/join.
  manatal: { patterns: ["www.careers-page.com/*", "careers-page.com/*"], path: 0 },
  zohorecruit: { patterns: ["*.zohorecruit.com/jobs/*", "*.zohorecruit.eu/jobs/*"], composite: true },
  freshteam: { patterns: ["*.freshteam.com/jobs*"], host: true },
  dover: { patterns: ["app.dover.com/apply/*", "jobs.dover.com/*"], path: 1 },
  gusto: { patterns: ["jobs.gusto.com/boards/*"], path: 1 },
  join: { patterns: ["join.com/companies/*"], composite: true },
  // Wave 2 (2026-12-29): Trakstar Hire / Recruiterbox, host slug.
  trakstar: { patterns: ["*.recruiterbox.com/*", "*.hire.trakstar.com/*"], host: true },
};
const wanted = (args.sources || Object.keys(SOURCES).join(",")).split(",").map((s) => s.trim()).filter((s) => SOURCES[s]);

const RESERVED = new Set(["www", "api", "app", "jobs", "careers", "embed", "static", "assets", "help", "support", "login", "admin", "about", "blog", "en", "de", "fr", "es", "nl", "search", "favicon.ico", "robots.txt", "sitemap.xml", "feed", "404", "developers", "ats"]);
const SLUG_RE = /^[a-z0-9][a-z0-9._~-]{1,140}$/i;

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
    rippling: ["ats.rippling.com"],
    gem: ["jobs.gem.com"],
    adpmyjobs: ["myjobs.adp.com"],
  };
  if (HOSTS[source] && !HOSTS[source].includes(u.hostname)) return null;
  if (source === "recruitee" && !u.hostname.endsWith(".recruitee.com")) return null;
  if (source === "teamtailor" && !u.hostname.endsWith(".teamtailor.com")) return null;
  if (source === "personio" && !/\.jobs\.personio\.(com|de)$/.test(u.hostname)) return null;
  if (source === "breezy" && !u.hostname.endsWith(".breezy.hr")) return null;
  if (source === "bamboohr" && !u.hostname.endsWith(".bamboohr.com")) return null;
  if (source === "pinpoint" && !u.hostname.endsWith(".pinpointhq.com")) return null;
  if (source === "homerun" && !u.hostname.endsWith(".homerun.co")) return null;
  // Enterprise composite slugs: host~site.
  if (source === "oracle") {
    if (!u.hostname.endsWith(".oraclecloud.com")) return null;
    const m = u.pathname.match(/\/sites\/([A-Za-z0-9_-]+)/);
    if (!m) return null;
    return `${u.hostname}~${m[1]}`.toLowerCase();
  }
  if (source === "workday") {
    if (!/^[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com$/i.test(u.hostname)) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    const site = /^[a-z]{2}-[A-Z]{2}$/.test(parts[0] || "") ? parts[1] : parts[0];
    if (!site || RESERVED.has(site.toLowerCase())) return null;
    return `${u.hostname}~${site}`.toLowerCase();
  }
  if (source === "icims") {
    if (!u.hostname.endsWith(".icims.com") || u.hostname === "www.icims.com") return null;
    return u.hostname.toLowerCase();
  }
  if (source === "successfactors") {
    if (!/\.jobs\.hr\.cloud\.sap$/i.test(u.hostname) && !u.hostname.endsWith(".jobs2web.com")) return null;
    return u.hostname.toLowerCase();
  }
  if (source === "jazzhr" && !u.hostname.endsWith(".applytojob.com")) return null;
  if (source === "paylocity") {
    if (u.hostname !== "recruiting.paylocity.com") return null;
    const m = u.pathname.match(/\/jobs\/All\/([0-9a-f-]{36})/i);
    return m ? m[1].toLowerCase() : null;
  }
  if (source === "comeet") {
    if (!/^www\.comeet\.(com|co)$/.test(u.hostname)) return null;
    const m = u.pathname.match(/^\/jobs\/([^/?#]+)\/([A-Fa-f0-9]+\.[A-Fa-f0-9]+)(?:\/|$)/);
    if (!m) return null;
    let slug; try { slug = decodeURIComponent(m[1]).toLowerCase(); } catch { return null; }
    if (!SLUG_RE.test(slug) || RESERVED.has(slug)) return null;
    return `${slug}~${m[2].toUpperCase()}`;
  }
  if (source === "manatal" && !/^(www\.)?careers-page\.com$/.test(u.hostname)) return null;
  if (source === "zohorecruit") {
    if (!/^[a-z0-9-]+\.zohorecruit\.(com|eu)$/i.test(u.hostname)) return null;
    return u.hostname.toLowerCase();
  }
  if (source === "freshteam" && !u.hostname.endsWith(".freshteam.com")) return null;
  if (source === "trakstar" && !u.hostname.endsWith(".recruiterbox.com") && !u.hostname.endsWith(".hire.trakstar.com")) return null;
  if (source === "dover") {
    const parts = u.pathname.split("/").filter(Boolean);
    const slug = u.hostname === "app.dover.com" ? (parts[0] === "apply" ? parts[1] : null)
      : u.hostname === "jobs.dover.com" ? parts[0] : null;
    if (!slug || RESERVED.has(slug.toLowerCase()) || !SLUG_RE.test(slug)) return null;
    return slug.toLowerCase();
  }
  if (source === "gusto") {
    if (u.hostname !== "jobs.gusto.com") return null;
    const parts = u.pathname.split("/").filter(Boolean);
    const seg = parts[0] === "boards" ? parts[1] : null;
    // Whole "<slug>-<uuid>" segment is the board id; fold renamed twins
    // to one board per uuid later via validator boardSlug.
    if (!seg || !/-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(seg)) return null;
    return seg.toLowerCase();
  }
  if (source === "join") {
    if (!/^(www\.)?join\.com$/.test(u.hostname)) return null;
    const parts = u.pathname.split("/").filter(Boolean);
    // /companies/<domain>/<jobId>-<slug>: numeric job id resolves the
    // numeric company id via Join GraphQL at validation time.
    if (parts[0] !== "companies" || !parts[1] || !parts[2]) return null;
    const jobId = parts[2].match(/^(\d+)-/)?.[1];
    if (!jobId) return null;
    return `${parts[1].toLowerCase()}~${jobId}`;
  }
  if (source === "adpmyjobs") {
    const parts = u.pathname.split("/").filter(Boolean);
    if (!["cx", "auth"].includes(parts[1] || "")) return null;
  }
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
  greenhouse: ["io,greenhouse,job-boards)/", "io,greenhouse,boards)/"],
  ashby: ["com,ashbyhq,jobs)/"],
  lever: ["co,lever,jobs)/", "co,lever,eu,jobs)/"], // EU host jobs.eu.lever.co reversed-label order (fixed 2026-12-29)
  smartrecruiters: ["com,smartrecruiters,jobs)/", "com,smartrecruiters,careers)/"],
  workable: ["com,workable,apply)/"],
  recruitee: ["com,recruitee,"],
  personio: ["com,personio,jobs,", "de,personio,jobs,"],
  teamtailor: ["com,teamtailor,"],
  breezy: ["hr,breezy,"],
  bamboohr: ["com,bamboohr,"],
  pinpoint: ["com,pinpointhq,"],
  homerun: ["co,homerun,"],
  rippling: ["com,rippling,ats)/"],
  oracle: ["com,oraclecloud,"],
  workday: ["com,myworkdayjobs,"],
  icims: ["com,icims,"],
  successfactors: ["sap,cloud,hr,jobs,", "com,jobs2web,"],
  jazzhr: ["com,applytojob,"],
  paylocity: ["com,paylocity,recruiting)/"],
  gem: ["com,gem,jobs)/"],
  adpmyjobs: ["com,adp,myjobs)/"],
  comeet: ["com,comeet,www)/jobs/", "co,comeet,www)/jobs/"],
  manatal: ["com,careers-page)/", "com,careers-page,www)/"],
  zohorecruit: ["com,zohorecruit,", "eu,zohorecruit,"],
  freshteam: ["com,freshteam,"],
  dover: ["com,dover,app)/apply/", "com,dover,jobs)/"],
  gusto: ["com,gusto,jobs)/boards/"],
  join: ["com,join)/companies/"],
  trakstar: ["com,recruiterbox,", "com,trakstar,hire,"],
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
      let res = null;
      for (let attempt = 0; attempt < 3 && !res; attempt++) {
        try {
          res = await fetch(`https://data.commoncrawl.org/cc-index/collections/${index}/indexes/${file}`, {
            headers: { "User-Agent": UA, Range: `bytes=${offset}-${offset + length - 1}` },
          });
        } catch { if (attempt === 2) { console.log(`${source} ${index} block ${file}: fetch failed`); } }
      }
      if (!res) continue;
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
  async breezy(slug) {
    const { status, data } = await fetchJson(`https://${slug}.breezy.hr/json`);
    return Array.isArray(data) ? { jobs: data.length, name: data[0]?.company?.name || null, status } : null;
  },
  async bamboohr(slug) {
    const { status, data } = await fetchJson(`https://${slug}.bamboohr.com/careers/list`);
    if (!Array.isArray(data?.result)) return null;
    let name = null;
    if (data.result.length > 0) {
      const info = await fetchJson(`https://${slug}.bamboohr.com/careers/company-info`);
      name = info.data?.result?.name || null;
    }
    return { jobs: data.result.length, name, status };
  },
  async pinpoint(slug) {
    const { status, data } = await fetchJson(`https://${slug}.pinpointhq.com/postings.json`);
    return Array.isArray(data?.data) ? { jobs: data.data.length, name: null, status } : { jobs: -1, status };
  },
  async homerun(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://feed.homerun.co/${slug}`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return null;
      const text = await res.text();
      if (!/<feed|<entry/.test(text)) return null;
      const jobs = (text.match(/<entry>/g) || []).length;
      const name = text.match(/<feed[\s\S]*?<title[^>]*>(?:<!\[CDATA\[)?([^<\]]+)/)?.[1]?.trim() || null;
      return { jobs, name, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async rippling(slug) {
    const { status, data } = await fetchJson(
      `https://api.rippling.com/platform/api/ats/v2/board/${encodeURIComponent(slug)}/jobs?groupJobsByLocation=true&page=0&pageSize=1`);
    return data && typeof data.totalItems === "number"
      ? { jobs: data.totalItems, name: null, status } : { jobs: -1, status };
  },
  async oracle(slug) {
    const [host, site] = slug.split("~");
    const sites = await fetchJson(`https://${host}/hcmRestApi/resources/latest/recruitingCESites?onlyData=true&limit=200`);
    const match = (sites.data?.items || []).find((x) => String(x.SiteNumber).toLowerCase() === site);
    if (!match) return null; // unknown site silently serves a default site
    const { status, data } = await fetchJson(`https://${host}/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList&finder=findReqs;siteNumber=${encodeURIComponent(match.SiteNumber)},limit=1,offset=0`);
    const total = data?.items?.[0]?.TotalJobsCount;
    return typeof total === "number" ? { jobs: total, name: match.SiteName || null, status, host } : null;
  },
  async workday(slug) {
    const [host, site] = slug.split("~");
    const tenant = host.split(".")[0];
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://${host}/wday/cxs/${tenant}/${encodeURIComponent(site)}/jobs`, {
        method: "POST", signal: ctl.signal,
        headers: { "User-Agent": UA, "Content-Type": "application/json", Accept: "application/json", Origin: `https://${host}`, Referer: `https://${host}/${site}/` },
        body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText: "" }),
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      return data && Array.isArray(data.jobPostings) ? { jobs: data.total ?? data.jobPostings.length, name: null, status: res.status, host } : null;
    } catch { return null; } finally { clearTimeout(t); }
  },
  async icims(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://${slug}/jobs/search?ss=1&in_iframe=1`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return null;
      const text = await res.text();
      const jobs = new Set([...text.matchAll(/\/jobs\/(\d+)\//g)].map((m) => m[1])).size;
      return { jobs, name: null, status: res.status, host: slug };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async successfactors(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await fetch(`https://${slug}/sitemal.xml`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return null;
      const text = await res.text();
      const jobs = (text.match(/<item>/g) || []).length;
      const name = text.match(/<g:employer>([^<]+)<\/g:employer>/)?.[1]?.trim() || null;
      return { jobs, name, status: res.status, host: slug };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async jazzhr(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://app.jazz.co/feeds/export/jobs/${encodeURIComponent(slug)}`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return null;
      const text = await res.text();
      return { jobs: (text.match(/<job>/g) || []).length, name: null, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async paylocity(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://recruiting.paylocity.com/recruiting/jobs/All/${encodeURIComponent(slug)}`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return null;
      const text = await res.text();
      const m = text.match(/window\.pageData\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/);
      let jobs = 0, name = null;
      if (m) { try { const d = JSON.parse(m[1]); jobs = d.Jobs?.length || 0; name = d.ModuleTitle || d.CompanyName || null; } catch {} }
      return { jobs, name, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },

  async gem(slug) {
    // Shared host; not-found is HTTP 200 with jobBoardExternal null.
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch("https://jobs.gem.com/api/public/graphql/batch", {
        method: "POST", signal: ctl.signal,
        headers: { "User-Agent": UA, "Content-Type": "application/json", Accept: "application/json", Origin: "https://jobs.gem.com", Referer: `https://jobs.gem.com/${encodeURIComponent(slug)}` },
        body: JSON.stringify([{ operationName: "JobBoardList", variables: { boardId: slug }, query: "query JobBoardList($boardId: String!) { oatsExternalJobPostings(boardId: $boardId) { jobPostings { extId } } jobBoardExternal(vanityUrlPath: $boardId) { id teamDisplayName } }" }]),
      });
      if (!res.ok) return { jobs: -1, status: res.status };
      const data = await res.json().catch(() => null);
      const root = Array.isArray(data) ? data[0]?.data : null;
      if (!root?.jobBoardExternal) return null;
      return { jobs: root.oatsExternalJobPostings?.jobPostings?.length ?? 0, name: root.jobBoardExternal.teamDisplayName || null, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },

  async adpmyjobs(slug) {
    const { status, data } = await fetchJson(`https://myjobs.adp.com/public/staffing/v1/career-site/${encodeURIComponent(slug)}`);
    if (!data?.active || data?.settings?.careerSiteType !== "External") return data ? null : { jobs: -1, status };
    return { jobs: 1, name: data.clientName || null, status };
  },
  async comeet(slug) {
    const [name, uid] = slug.split("~");
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://www.comeet.com/jobs/${encodeURIComponent(name)}/${encodeURIComponent(uid)}`,
        { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return { jobs: -1, status: res.status };
      const text = await res.text();
      // Dead boards serve a generic 200 page without COMPANY_DATA.
      const cm = text.match(/COMPANY_DATA\s*=\s*(\{[\s\S]*?\});/);
      if (!cm) return null;
      let company = null; try { company = JSON.parse(cm[1]).name || null; } catch {}
      const jobs = (text.match(/"uid"\s*:/g) || []).length;
      return { jobs: Math.max(jobs, 0), name: company, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async manatal(slug) {
    const { status, data } = await fetchJson(`https://open.api.manatal.com/open/v3/career-page/${encodeURIComponent(slug)}/jobs/`);
    if (!data || !Array.isArray(data.results)) return data ? null : { jobs: -1, status };
    return { jobs: typeof data.count === "number" ? data.count : data.results.length, name: null, status };
  },
  async zohorecruit(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://${slug}/jobs/Careers`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return { jobs: -1, status: res.status };
      const text = await res.text();
      const idAt = text.search(/id=["']jobs["']/i);
      if (idAt < 0) return null;
      const tag = text.slice(text.lastIndexOf("<input", idAt), text.indexOf(">", idAt) + 1);
      const m = tag.match(/value=["']([\s\S]*?)["']/i);
      if (!m) return null;
      let openings; try { openings = JSON.parse(m[1].replace(/&#34;/g, '"').replace(/&quot;/g, '"').replace(/&amp;/g, "&")); } catch { return null; }
      if (!Array.isArray(openings)) return null;
      return { jobs: openings.filter((o) => o?.Publish).length, name: null, status: res.status, host: slug };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async freshteam(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://${slug}.freshteam.com/jobs`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return { jobs: -1, status: res.status };
      const text = await res.text();
      const jobs = new Set([...text.matchAll(/\/jobs\/([A-Za-z0-9_-]{12})(?:[/?#"']|$)/g)].map((x) => x[1])).size;
      return { jobs, name: null, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async dover(slug) {
    const resolved = await fetchJson(`https://app.dover.com/api/v1/careers-page-slug/${encodeURIComponent(slug)}`);
    if (!resolved.data?.id) return resolved.data ? null : { jobs: -1, status: resolved.status };
    const { status, data } = await fetchJson(`https://app.dover.com/api/v1/careers-page/${encodeURIComponent(resolved.data.id)}/jobs?limit=300&offset=0`);
    if (!data || !Array.isArray(data.results)) return { jobs: -1, status };
    return { jobs: data.results.filter((j) => j?.is_published && !j?.is_sample).length, name: null, status };
  },
  async gusto(slug) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch(`https://jobs.gusto.com/boards/${encodeURIComponent(slug)}`, { headers: { "User-Agent": UA }, signal: ctl.signal });
      if (!res.ok) return { jobs: -1, status: res.status };
      const text = await res.text();
      const jobs = new Set([...text.matchAll(/\/postings\/[^"']*-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/gi)].map((x) => x[1])).size;
      const name = slug.replace(/-[0-9a-f-]{36}$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      return { jobs, name, status: res.status };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async join(slug) {
    const [domain, jobId] = slug.split("~");
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000);
    try {
      const res = await fetch("https://join.com/candidate-api/graphql", {
        method: "POST", signal: ctl.signal,
        headers: { "User-Agent": UA, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: "query PublicJob($input: PublicJobInput!) { publicJob(input: $input) { company { id domain } } }", variables: { input: { id: Number(jobId) } } }),
      });
      if (!res.ok) return { jobs: -1, status: res.status };
      const data = await res.json().catch(() => null);
      const company = data?.data?.publicJob?.company;
      if (!company?.id) return null;
      const list = await fetch("https://join.com/candidate-api/graphql", {
        method: "POST", signal: ctl.signal,
        headers: { "User-Agent": UA, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query: "query PublicJobsList($input: PublicJobsQueryInput!) { publicJobs(input: $input) { items { id } pageInfo { rowCount } } }", variables: { input: { companyId: company.id, paginationPage: { page: 1, pageSize: 5 } } } }),
      });
      const listData = await list.json().catch(() => null);
      const jobs = listData?.data?.publicJobs?.pageInfo?.rowCount;
      return { jobs: typeof jobs === "number" ? jobs : 0, name: domain.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), status: res.status, boardSlug: String(company.id) };
    } catch { return null; } finally { clearTimeout(t); }
  },
  async trakstar(slug) {
    if (["demoaccount", "trakstar", "jsapi", "apiv1"].includes(slug)) return null;
    const { status, data } = await fetchJson(`https://jsapi.recruiterbox.com/v1/openings?client_name=${encodeURIComponent(slug)}&offset=0&limit=1`);
    return data && typeof data.meta?.total === "number" ? { jobs: data.meta.total, name: null, status } : null;
  },
};

function prettify(slug, source = "") {
  // Composite/host slugs: name from the tenant label only, never the
  // vendor host ("Acme Wd1 Myworkdayjobs Com~Careers" is not a company).
  let s = slug;
  if (source === "workday") s = slug.split("~")[0].split(".")[0];
  else if (source === "icims") s = slug.replace(/\.icims\.com$/, "").replace(/^(careers|jobs|career)-/, "");
  else if (source === "successfactors") s = slug.replace(/\.(jobs2web\.com|jobs\.hr\.cloud\.sap)$/, "").replace(/^(careers|jobs)-/, "");
  else if (source === "oracle" || source === "comeet") s = slug.split("~")[0].split(".")[0];
  else if (source === "zohorecruit") s = slug.split(".")[0];
  else if (source === "gusto") s = slug.replace(/-[0-9a-f-]{36}$/i, "");
  else if (source === "join") s = slug.split("~")[0];
  return s.replace(/[-_.~]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).trim();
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

let priorBoards = [];
if (args.merge || args.known) {
  try {
    const knownPath = args.known || OUT;
    const prior = await import(knownPath.startsWith("/") ? `${knownPath}?t=${Date.now()}` : `../${knownPath}?t=${Date.now()}`);
    priorBoards = prior.DISCOVERED_BOARDS || [];
  } catch { /* no prior file */ }
}
const priorKeys = new Set(priorBoards.map((b) => `${b.source}:${b.slug}`));

const boards = [];
for (const source of wanted) {
  const slugs = [...(await discoverSlugs(source))]
    .filter((s) => !existing.has(`${source}:${s}`) && !priorKeys.has(`${source}:${s}`));
  console.log(`${source}: validating ${slugs.length} new slugs...`);
  let done = 0;
  const statusHist = {};
  const valid = args["no-validate"]
    ? slugs.map((slug) => ({ source, slug, name: prettify(slug, source), jobs: 0 }))
    : await mapLimit(slugs, CONCURRENCY, async (slug) => {
    const r = await VALIDATORS[source](slug);
    if (DELAY_MS > 0) await new Promise((res) => setTimeout(res, DELAY_MS));
    const key = r && r.jobs >= 0 ? (r.jobs >= 1 ? "ok-jobs" : "ok-empty") : `null:${r?.status ?? "err"}`;
    statusHist[key] = (statusHist[key] || 0) + 1;
    if (++done % 500 === 0) console.log(`  ${source} ${done}/${slugs.length}`);
    if (!r || r.jobs < 1) return null;
    const boardSlug = r.boardSlug || slug;
    return { source, slug: boardSlug, name: r.name || prettify(slug, source), jobs: r.jobs, ...(r.host ? { host: r.host } : {}) };
  });
  console.log(`${source}: validation outcomes`, JSON.stringify(statusHist));
  // Fold twins resolving to the same board (gusto renamed slugs, join
  // domain~jobId -> company id): keep the highest-yield spelling.
  const bySlug = new Map();
  for (const b of valid) {
    const prev = bySlug.get(b.slug);
    if (!prev || b.jobs > prev.jobs) bySlug.set(b.slug, b);
  }
  valid.length = 0; valid.push(...bySlug.values());
  valid.sort((a, b) => b.jobs - a.jobs);
  console.log(`${source}: ${valid.length} boards, ${valid.reduce((n, b) => n + b.jobs, 0)} postings`);
  boards.push(...valid);
}

if (args.merge && (!args.known || args.known === OUT)) {
  const seen = new Set(boards.map((b) => `${b.source}:${b.slug}`));
  for (const b of priorBoards) if (!seen.has(`${b.source}:${b.slug}`)) boards.push({ ...b, jobs: 0 });
}
boards.sort((a, b) => a.source.localeCompare(b.source) || b.jobs - a.jobs);
const header = `// Generated by scripts/discover-ats-boards.mjs from Common Crawl ${INDEX}\n// (slug discovery only; worker verifies each board against the vendor\n// public endpoint on first fetch, ${new Date().toISOString().slice(0, 10)}).\n// ${boards.length} discovered candidate boards.\n`;
await writeFile(OUT, `${header}export const DISCOVERED_BOARDS = ${JSON.stringify(boards.map(({ jobs, ...b }) => b))};\n`);
console.log(`Wrote ${boards.length} boards to ${OUT}`);
// Keep-alive sockets from validation fetches otherwise hold the process
// open for minutes after the registry is written, stalling the driver.
process.exit(0);
