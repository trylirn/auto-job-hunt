// Audit live worldwide-labelled Eplicant jobs against employer JobPosting
// applicantLocationRequirements markup + posting text.
// Usage: node scripts/audit-worldwide-jobs.mjs [--out report.json]
// Rate-limited: concurrency 3, 350ms between employer-page fetches,
// identifying UA. Employer URLs are re-derived from the public ATS board
// APIs (signed-out Eplicant API hides apply URLs); title+location matched.
import { writeFileSync } from "node:fs";
import {
  applicantLocationRequirements,
  classifyWorldwide,
} from "../worker/src/worldwide-audit.js";
import { DISCOVERED_BOARDS } from "../worker/src/ats-boards.generated.js";
import * as curated from "../worker/src/ats-companies.js";

const UA = "EplicantWorldwideAudit/1.0 (+https://eplicant.com; eligibility-label check)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

async function getJson(url) {
  const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
  if (!res.ok) return null;
  try { return await res.json(); } catch { return null; }
}

function boardSlug(source, company) {
  const curatedLists = {
    greenhouse: curated.GREENHOUSE_COMPANIES,
    lever: curated.LEVER_COMPANIES,
    ashby: curated.ASHBY_COMPANIES,
  };
  for (const b of curatedLists[source] || []) {
    if (norm(b.name) === norm(company) || norm(b.slug) === norm(company)) return b.slug;
  }
  for (const b of DISCOVERED_BOARDS) {
    if (b.source === source && (norm(b.name) === norm(company) || norm(b.slug) === norm(company))) return b.slug;
  }
  return null;
}

async function boardJobs(source, slug) {
  if (source === "greenhouse") {
    const d = await getJson(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs`);
    return (d?.jobs || []).map((j) => ({ title: j.title, location: j.location?.name, url: j.absolute_url }));
  }
  if (source === "ashby") {
    const d = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}`);
    return (d?.jobs || []).map((j) => ({
      title: j.title,
      location: [j.location, ...(j.secondaryLocations || []).map((l) => l?.location || l?.name || l)]
        .filter(Boolean).join("; "),
      url: j.jobUrl || j.applyUrl,
    }));
  }
  if (source === "lever") {
    let d = await getJson(`https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
    if (!Array.isArray(d)) d = await getJson(`https://api.eu.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`);
    return (Array.isArray(d) ? d : []).map((j) => ({
      title: j.text, location: j.categories?.location, url: j.hostedUrl || j.applyUrl,
    }));
  }
  return [];
}

async function main() {
  const jobs = [];
  for (let page = 1; page <= 20; page++) {
    const d = await getJson(`https://eplicant.com/api/jobs?worldwide=1&pageSize=50&page=${page}`);
    if (!d?.jobs?.length) break;
    jobs.push(...d.jobs);
    if (jobs.length >= d.totalCount) break;
  }
  console.log(`worldwide jobs: ${jobs.length}`);

  // Map each job to its employer page via the ATS board API.
  const boards = new Map();
  for (const job of jobs) {
    const key = `${job.source}:${job.company}`;
    if (!boards.has(key)) {
      const slug = boardSlug(job.source, job.company);
      boards.set(key, slug ? await boardJobs(job.source, slug) : []);
      await sleep(350);
    }
    const candidates = boards.get(key).filter((b) => norm(b.title) === norm(job.title));
    const exact = candidates.find((b) => norm(b.location) === norm(job.location));
    job.employer_url = (exact || candidates[0])?.url || null;
  }

  const results = [];
  let active = 0;
  const queue = [...jobs];
  async function worker() {
    while (queue.length) {
      const job = queue.shift();
      let markup = null, httpStatus = null;
      if (job.employer_url) {
        try {
          const res = await fetch(job.employer_url, {
            headers: { "user-agent": UA }, redirect: "follow",
            signal: AbortSignal.timeout(20000),
          });
          httpStatus = res.status;
          if (res.ok) markup = applicantLocationRequirements(await res.text());
        } catch { httpStatus = "error"; }
        await sleep(350);
      }
      const c = classifyWorldwide({
        location: job.location, title: job.title,
        description: job.clean_description || job.description,
        markupCountries: markup,
      });
      results.push({
        slug: job.slug, title: job.title, company: job.company,
        source: job.source, location: job.location, title: job.title,
        employer_url: job.employer_url, http_status: httpStatus,
        markup_countries: markup, ...c,
      });
    }
  }
  await Promise.all([worker(), worker(), worker()]);

  const counts = {};
  for (const r of results) counts[r.verdict] = (counts[r.verdict] || 0) + 1;
  const unreachable = results.filter((r) => !r.employer_url || r.markup_countries === null).length;
  console.log(JSON.stringify({ audited: results.length, ...counts, unreachable_or_no_markup: unreachable }, null, 2));
  for (const r of results.filter((r) => r.verdict !== "keep")) {
    console.log(`${r.verdict.toUpperCase()} ${r.company} | ${r.title} | ${r.location} -> ${r.correctedLocation} | ${r.reason}`);
  }
  const outIdx = process.argv.indexOf("--out");
  if (outIdx > -1) writeFileSync(process.argv[outIdx + 1], JSON.stringify(results, null, 2));
}

main();
