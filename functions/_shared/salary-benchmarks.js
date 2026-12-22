// Salary benchmark maths for the edge renderer (bot HTML for /tools,
// category and combo hubs). Port of src/lib/salaryBenchmarks.ts — keep the
// two in sync so the figures a crawler reads are the figures React shows.
// Only USD annual ranges feed the benchmarks; groups with < 3 listings are
// never published as data.

export const JOB_FAMILIES = [
  "Engineering", "Product", "Design", "Data & Analytics", "Marketing",
  "Sales", "Customer Support", "Operations", "Finance & Legal",
  "People & Recruiting",
];

export const LEVELS = ["Entry / Junior", "Mid", "Senior", "Lead / Staff", "Director+"];

const FAMILY_KEYWORDS = [
  ["Data & Analytics", /\b(data scientist|data engineer|analytics|analyst|machine learning|ml |ai engineer|bi )\b/i],
  ["Engineering", /\b(engineer|developer|devops|sre|architect|programmer|qa|security|infrastructure|technical lead)\b/i],
  ["Product", /\b(product manager|product owner|product lead|technical program|program manager|product )\b/i],
  ["Design", /\b(designer|design|ux|ui|creative director|brand studio)\b/i],
  ["Marketing", /\b(marketing|growth|content|seo|communications|social media|brand)\b/i],
  ["Sales", /\b(sales|account executive|business development|partnerships|revenue|account manager)\b/i],
  ["Customer Support", /\b(support|customer success|customer experience|technical support|service desk)\b/i],
  ["Finance & Legal", /\b(finance|accounting|accountant|controller|legal|counsel|tax|payroll|audit)\b/i],
  ["People & Recruiting", /\b(recruit|talent|people |human resources|hr )\b/i],
  ["Operations", /\b(operations|operational|ops|logistics|supply|project manager|administrator|coordinator)\b/i],
];

export function classifyFamily(title) {
  for (const [family, re] of FAMILY_KEYWORDS) if (re.test(title)) return family;
  return null;
}

export function classifyLevel(title) {
  const t = String(title).toLowerCase();
  if (/\b(chief|vp|vice president|head of|director|president)\b/.test(t)) return "Director+";
  if (/\b(staff|principal|lead|architect)\b/.test(t)) return "Lead / Staff";
  if (/\b(senior|sr\.?|snr|manager|mgr)\b/.test(t)) return "Senior";
  if (/\b(intern|junior|jr\.?|entry|associate|apprentice|graduate|assistant|i{1,2}\b)\b/.test(t))
    return "Entry / Junior";
  return "Mid";
}

/** Parse a USD salary string into numeric annual values. [] for non-USD. */
export function parseUsdAmounts(salary) {
  if (/(CA\$|AU?\$|NZ\$|S\$|R\$|HK\$|£|€|₹|¥|₦|zł|CHF|SEK|NOK|DKK)/i.test(salary)) return [];
  if (!/\$/.test(salary)) return [];
  const head = String(salary).split("•")[0];
  const out = [];
  const re = /\$\s*([\d,]+(?:\.\d+)?)\s*([kKmM])?/g;
  let m;
  while ((m = re.exec(head))) {
    let value = parseFloat(m[1].replace(/,/g, ""));
    if (!Number.isFinite(value)) continue;
    const suffix = (m[2] || "").toLowerCase();
    if (suffix === "k") value *= 1_000;
    else if (suffix === "m") value *= 1_000_000;
    if (value < 10_000 || value > 2_000_000) continue;
    out.push(value);
  }
  return out;
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/** rows: [{title, salary}] -> { benchmarks, sampleSize } (same maths as React). */
export function computeBenchmarks(rows) {
  const buckets = new Map();
  let sampleSize = 0;
  for (const row of rows ?? []) {
    if (!row?.salary || !row?.title) continue;
    const amounts = parseUsdAmounts(row.salary);
    if (!amounts.length) continue;
    const family = classifyFamily(row.title);
    if (!family) continue;
    const level = classifyLevel(row.title);
    const mid = (Math.min(...amounts) + Math.max(...amounts)) / 2;
    const key = `${family}|${level}`;
    const arr = buckets.get(key) ?? [];
    arr.push(mid);
    buckets.set(key, arr);
    sampleSize += 1;
  }
  const benchmarks = [];
  for (const [key, values] of buckets) {
    const [family, level] = key.split("|");
    const sorted = [...values].sort((a, b) => a - b);
    benchmarks.push({
      family, level, count: sorted.length,
      low: percentile(sorted, 0.25),
      median: percentile(sorted, 0.5),
      high: percentile(sorted, 0.75),
    });
  }
  return { benchmarks, sampleSize };
}

export function formatUsd(value) {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return `$${Math.round(value / 1000).toLocaleString("en-US")}K`;
}

const escHtml = (s) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");

/** Full family x level median table for /tools bot HTML. "" if no data. */
export function salaryTableHtml(benchmarks, sampleSize) {
  if (!benchmarks?.length || sampleSize < 3) return "";
  const cell = (family, level) => {
    const b = benchmarks.find((x) => x.family === family && x.level === level);
    return b && b.count >= 3 ? `${formatUsd(b.median)} (${b.count})` : "—";
  };
  return `<h2>Remote salary benchmarks by role and level</h2>
<p>Median annual pay in USD from ${sampleSize.toLocaleString("en-US")} live listings that publish a US-dollar salary range, with the number of listings behind each figure in brackets. Blank cells have fewer than three listings, so no figure is published rather than inventing one. Figures update as listings arrive and close.</p>
<table><caption>Median remote salary by job family and experience level (USD, annual)</caption>
<thead><tr><th scope="col">Job family</th>${LEVELS.map((l) => `<th scope="col">${escHtml(l)}</th>`).join("")}</tr></thead>
<tbody>${JOB_FAMILIES.map((f) =>
    `<tr><th scope="row">${escHtml(f)}</th>${LEVELS.map((l) => `<td>${cell(f, l)}</td>`).join("")}</tr>`).join("\n")}
</tbody></table>`;
}

/** One family's low/median/high by level, for category + combo bot HTML. */
export function familySalaryHtml(benchmarks, family, heading) {
  const rows = LEVELS
    .map((l) => benchmarks?.find((b) => b.family === family && b.level === l))
    .filter((b) => b && b.count >= 3);
  const sample = rows.reduce((n, b) => n + b.count, 0);
  if (sample < 3) return "";
  return `<h2>${escHtml(heading)}</h2>
<p>Annual USD, from ${sample.toLocaleString("en-US")} live listings that state a salary range. Low and high are the 25th and 75th percentiles of the published ranges; the listing count shows how much data sits behind each figure.</p>
<table><caption>${escHtml(heading)} (USD, annual)</caption>
<thead><tr><th scope="col">Level</th><th scope="col">Low</th><th scope="col">Median</th><th scope="col">High</th><th scope="col">Listings</th></tr></thead>
<tbody>${rows.map((b) =>
    `<tr><th scope="row">${escHtml(b.level)}</th><td>${formatUsd(b.low)}</td><td>${formatUsd(b.median)}</td><td>${formatUsd(b.high)}</td><td>${b.count}</td></tr>`).join("\n")}
</tbody></table>`;
}
