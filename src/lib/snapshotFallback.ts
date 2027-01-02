import { GUIDES } from "../data/guides";
import { hubLocationMatches, isWorldwideLocation } from "./locationMatch";
import { displaySalary, REGION_HUB_SLUGS } from "./seo";
import { COUNTRY_HUBS } from "../data/countryHubs";
import { REMOTE_CATEGORIES } from "../data/remoteCategories";
import { classifyLevel, parseUsdAmounts } from "./salaryBenchmarks";

// Emergency static fallback: if the API errors (e.g. D1 daily rows-read
// quota exhausted), serve public/jobs-snapshot.json so homepage, search,
// category and company pages keep working with zero database reads.
type Snapshot = {
  generatedAt: string;
  counts: { jobs: number; worldwide: number; companies: number; lastChecked: string };
  jobs: any[];
  companies: any[];
  hubCounts: Record<string, number>;
  categoryCounts: Record<string, { jobs: number; worldwide: number }>;
};

const gateSnapshotJob=(j:any)=>({...j,apply_url:null,url:null,external_id:null,members_only:true});
let cached: Promise<Snapshot> | null = null;
function load(): Promise<Snapshot> {
  cached ??= fetch("/jobs-snapshot.json").then(async (r) => {
    if (!r.ok) throw new Error(`snapshot ${r.status}`);
    const d=await r.json(); d.jobs=(d.jobs||[]).map(gateSnapshotJob); return d;
  });
  return cached;
}

const lower = (v: unknown) => String(v ?? "").toLowerCase();
// Mirror of functions/_shared/job-filters.js normalizeEmployment so the
// snapshot means the same as live (Contract includes Contractor etc.).
function normalizeEmployment(...values: unknown[]): string {
  for (const value of values) {
    if (!value) continue;
    const s = String(value).toLowerCase().replace(/[_/]+/g, " ").replace(/-/g, " ")
      .replace(/\b(remote|hybrid|on ?site|onsite)\b/g, " ").replace(/\s+/g, " ").trim();
    if (!s) continue;
    const compact = s.replace(/ /g, "");
    if (/\b(intern|internship|internships|co ?op|apprentice|apprenticeship|trainee)\b/.test(s)) return "Internship";
    if (/\b(volunteer|volunteering|voluntary)\b/.test(s)) return "Volunteer";
    if (/\bindependent contractor\b/.test(s)) return "Contract";
    if (/\b(freelance|freelancer|freelancing|self employed)\b/.test(s)) return "Freelance";
    if (/\b(contract|contractor|contracting|contract to hire|fixed term|temporary|temp|temp to perm|seasonal|interim|locum|per diem|1099|c2c|corp to corp|w2 contract|consultant|consulting)\b/.test(s)) return "Contract";
    if (/\bpart ?time\b/.test(s) || compact === "parttime" || s === "pt" || /\bjob ?share\b/.test(s)) return "Part-time";
    if (/\bfull ?time\b/.test(s) || compact === "fulltime" || s === "ft" || /\b(permanent|regular)\b/.test(s)) return "Full-time";
  }
  return "";
}

const worldwideLoc = isWorldwideLocation;

function filterJobs(s: Snapshot, q: URLSearchParams) {
  let jobs = s.jobs.slice();
  const search = lower(q.get("search"));
  if (search)
    jobs = jobs.filter(
      (j) =>
        lower(j.title).includes(search) ||
        lower(j.company).includes(search) ||
        lower(j.description).includes(search),
    );
  const titleAny = (q.get("titleAny") || "").split("|").filter(Boolean).map(lower);
  if (titleAny.length)
    jobs = jobs.filter((j) => titleAny.some((t) => lower(j.title).includes(t)));
  if (q.get("jobType")) {
    const want = normalizeEmployment(q.get("jobType")) || q.get("jobType");
    jobs = jobs.filter((j) => normalizeEmployment(j.employment_type, j.job_type) === want);
  }
  const salaryMin = Number(q.get("salaryMin")) || 0;
  if (salaryMin) jobs = jobs.filter((j) => {
    const amounts = j.salary ? parseUsdAmounts(String(j.salary)) : [];
    return amounts.length > 0 && Math.min(...amounts) >= salaryMin;
  });
  if (q.get("level")) jobs = jobs.filter((j) => classifyLevel(j.title || "") === q.get("level"));
  const loc = q.get("location");
  if (loc)
    jobs =
      loc.toLowerCase() === "remote"
        ? jobs.filter((j) => j.is_remote || /remote/i.test(j.location || ""))
        : jobs.filter((j) => hubLocationMatches(loc, j.location));
  const days = { "24h": 1, week: 7, month: 30 }[q.get("dateRange") || ""];
  if (days) {
    const cutoff = Date.now() - days * 864e5;
    jobs = jobs.filter((j) => j.posted_at && Date.parse(j.posted_at) >= cutoff);
  }
  if (q.get("listingType") === "opportunities") jobs = [];
  if (q.get("opportunityCategory"))
    jobs = jobs.filter((j) => lower(j.category).includes(lower(q.get("opportunityCategory"))));
  if (q.get("category"))
    jobs = jobs.filter((j) => lower(j.category).includes(lower(q.get("category"))));
  if (q.get("company")) jobs = jobs.filter((j) => j.company === q.get("company"));
  if (q.get("title")) jobs = jobs.filter((j) => j.title === q.get("title"));
  if (q.get("salary") === "1") jobs = jobs.filter((j) => displaySalary(j));
  if (q.get("worldwide") === "1") jobs = jobs.filter((j) => worldwideLoc(j.location));
  if (q.get("region") === "us")
    jobs = jobs.filter((j) => hubLocationMatches("United States", j.location));
  if (q.get("region") === "non-us")
    jobs = jobs.filter((j) => !hubLocationMatches("United States", j.location));
  if (q.get("sortBy") === "salary") {
    const maxUsd = (j: any) => {
      const amounts = j.salary ? parseUsdAmounts(String(j.salary)) : [];
      return amounts.length ? Math.max(...amounts) : 0;
    };
    jobs.sort((a, b) => maxUsd(b) - maxUsd(a) ||
      (b.posted_at || "").localeCompare(a.posted_at || ""));
  } else if (q.get("sortBy") === "posted_at")
    jobs.sort((a, b) => (b.posted_at || "").localeCompare(a.posted_at || ""));
  else if (q.get("sortBy") !== "closing")
    jobs.sort((a, b) => (b.created_at || "").localeCompare(a.created_at || "") ||
      (b.posted_at || "").localeCompare(a.posted_at || ""));
  return jobs;
}

// Blog fallback mirrors functions/_shared/posts-fallback.js: guide
// articles in post shape, so /blog is never blank during a D1 outage.
const staticPosts = () =>
  GUIDES.map((g) => ({
    id: `guide-${g.slug}`,
    slug: g.slug,
    title: g.title,
    excerpt: g.metaDescription,
    content_markdown: [
      g.intro,
      ...g.sections.flatMap((sec) => [
        `## ${sec.heading}`,
        ...sec.paragraphs,
        ...(sec.list?.length ? [sec.list.map((li) => `- ${li}`).join("\n")] : []),
      ]),
      ...(g.related?.length
        ? ["## Related", g.related.map((r) => `- [${r.label}](${r.to})`).join("\n")]
        : []),
    ].join("\n\n"),
    content_html: null,
    seo_title: g.metaTitle,
    meta_description: g.metaDescription,
    cover_image_url: null,
    author: "Eplicant Editorial Team",
    category: "Guides",
    tags: ["remote work", "guides"],
    citations: null,
    published_at: "2026-12-15T00:00:00.000Z",
  }));

/** Returns fallback data for a public read endpoint, or null if unsupported. */
export async function snapshotFallback<T>(path: string, init?: RequestInit): Promise<T | null> {
  const url = new URL(path, "https://eplicant.com");
  const p = url.pathname.replace(/^\/api\//, "");
  const q = url.searchParams;
  const method = (init?.method || "GET").toUpperCase();
  const supported =
    (method === "GET" &&
      ["jobs", "companies", "categories", "stats", "hub-counts", "combo-counts", "locations", "salary", "posts"].includes(p)) ||
    (method === "GET" && p.startsWith("jobs/")) ||
    (method === "GET" && p.startsWith("posts/")) ||
    (method === "POST" && p === "category-counts");
  if (!supported) return null;

  if (p === "posts") return staticPosts() as T;
  if (p.startsWith("posts/")) {
    const slug = decodeURIComponent(p.slice(6));
    return (staticPosts().find((post) => post.slug === slug) ?? null) as T | null;
  }

  const s = await load().catch(() => null);
  if (!s) return null;
  const meta = { snapshot: true, snapshotAt: s.generatedAt };

  if (p === "jobs") {
    const jobs = filterJobs(s, q);
    const page = Math.max(1, Number(q.get("page")) || 1);
    const size = Math.min(50, Math.max(1, Number(q.get("pageSize")) || 12));
    if (q.get("countOnly") === "1")
      return { jobs: [], totalCount: jobs.length, totalPages: Math.ceil(jobs.length / size), ...meta } as T;
    return {
      jobs: jobs.slice((page - 1) * size, page * size),
      totalCount: q.get("count") === "0" ? null : jobs.length,
      totalPages: q.get("count") === "0" ? null : Math.ceil(jobs.length / size),
      ...meta,
    } as T;
  }
  if (p.startsWith("jobs/")) {
    const key = decodeURIComponent(p.slice(5));
    const base = key.replace(/-[a-z0-9]{8}$/i, "");
    const job =
      s.jobs.find((j) => j.slug === key || j.id === key) ||
      s.jobs.find((j) => (j.slug || "").replace(/-[a-z0-9]{8}$/i, "") === base);
    return (job ?? null) as T | null;
  }
  if (p === "companies") {
    const search = lower(q.get("search"));
    const all = search
      ? s.companies.filter((c) => lower(c.company).includes(search))
      : s.companies;
    const limit = Math.min(45000, Math.max(1, parseInt(q.get("limit") || "", 10) || 1000));
    const offset = Math.max(0, parseInt(q.get("offset") || "", 10) || 0);
    return { companies: all.slice(offset, offset + limit), total: all.length, limit, offset, ...meta } as T;
  }
  if (p === "categories")
    return { categories: [{ category: "jobs", jobs: s.counts.jobs }], ...meta } as T;
  if (p === "stats") return { ...s.counts, ...meta } as T;
  if (p === "hub-counts") return { counts: s.hubCounts, ...meta } as T;
  if (p === "category-counts") return { counts: s.categoryCounts, ...meta } as T;
  if (p === "combo-counts") {
    const seen = new Set<string>();
    const rows = s.jobs.filter((j) => {
      const k = `${j.company}\n${j.title}`;
      return seen.has(k) ? false : (seen.add(k), true);
    });
    const counts: Record<string, number> = {};
    const categories: Record<string, number> = {};
    const comboHubs = COUNTRY_HUBS.filter((h) => !REGION_HUB_SLUGS.has(h.slug));
    for (const c of REMOTE_CATEGORIES) categories[c.slug] = 0;
    for (const r of rows) {
      const t = lower(r.title);
      const cats = REMOTE_CATEGORIES.filter((c) =>
        c.titleTerms.some((term) => t.includes(term.toLowerCase())));
      const hubSlugs = comboHubs
        .filter((h) => hubLocationMatches(h.locationQuery, r.location))
        .map((h) => h.slug);
      for (const c of cats) {
        categories[c.slug]++;
        for (const hs of hubSlugs) {
          const k = `${c.slug}|${hs}`;
          counts[k] = (counts[k] || 0) + 1;
        }
      }
    }
    return { counts, hubs: s.hubCounts, categories, ...meta } as T;
  }
  if (p === "locations")
    return {
      jobLocations: [...new Set(s.jobs.map((j) => j.location).filter(Boolean))].sort(),
      ...meta,
    } as T;
  if (p === "salary")
    return {
      rows: s.jobs.map((j) => ({ title: j.title, salary: displaySalary(j) })).filter((j) => j.salary),
      oldest: null,
      newest: s.generatedAt,
      ...meta,
    } as T;
  return null;
}
