/**
 * Salary benchmark maths for the Tools page.
 *
 * Listing salary strings look like:
 *   "$130K – $140K • Offers Equity"
 *   "CA$95,000 – CA$143,750 • Multiple Ranges"
 *   "$213.6K – $300K • Offers Equity • Offers Bonus"
 *   "£45K – £50K"
 * Only USD rows feed the published benchmarks so figures stay comparable.
 */

export interface SalaryRow {
  title: string;
  salary: string | null;
}

export const JOB_FAMILIES = [
  "Engineering",
  "Product",
  "Design",
  "Data & Analytics",
  "Marketing",
  "Sales",
  "Customer Support",
  "Operations",
  "Finance & Legal",
  "People & Recruiting",
] as const;
export type JobFamily = (typeof JOB_FAMILIES)[number];

export const LEVELS = [
  "Entry / Junior",
  "Mid",
  "Senior",
  "Lead / Staff",
  "Director+",
] as const;
export type Level = (typeof LEVELS)[number];

const FAMILY_KEYWORDS: [JobFamily, RegExp][] = [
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

export function classifyFamily(title: string): JobFamily | null {
  for (const [family, re] of FAMILY_KEYWORDS) {
    if (re.test(title)) return family;
  }
  return null;
}

export function classifyLevel(title: string): Level {
  const t = title.toLowerCase();
  if (/\b(chief|vp|vice president|head of|director|president)\b/.test(t)) return "Director+";
  if (/\b(staff|principal|lead|architect)\b/.test(t)) return "Lead / Staff";
  if (/\b(senior|sr\.?|snr|manager|mgr)\b/.test(t)) return "Senior";
  if (/\b(intern|junior|jr\.?|entry|associate|apprentice|graduate|assistant|i{1,2}\b)\b/.test(t))
    return "Entry / Junior";
  return "Mid";
}

/** Parse a USD salary string into numeric annual values. [] for non-USD.
 * Currency-blind parsing ranked "MXN $1,500,000" above every USD salary
 * (2027-01-02 live test): a bare $ is USD only when no other currency
 * marker is present anywhere in the string. Explicit non-USD codes,
 * prefixed-$ variants (MX$, CA$, R$...), symbols and currency words all
 * reject. Hourly/monthly/weekly/daily USD figures are annualised;
 * ranges may omit the second $ ("$120k - 160k") or carry a trailing
 * USD ("120k-160k USD"). */
const NON_USD_RE = /(?:(?<![A-Za-z])(?:MX\$|Mex\$|CA\$|C\$|AU?\$|NZ\$|S\$|HK\$|NT\$|R\$)|£|€|₹|¥|₦|₱|₺|₪|฿|₫|₩|₽|₴|₸|zł|Kč|\b(?:MXN|BRL|ARS|CLP|COP|PEN|UYU|GTQ|DOP|CRC|EUR|GBP|CAD|AUD|NZD|SGD|HKD|TWD|PHP|INR|PKR|BDT|LKR|NPR|ZAR|NGN|KES|GHS|EGP|MAD|PLN|CZK|HUF|RON|BGN|TRY|ILS|AED|SAR|QAR|KWD|BHD|OMR|JOD|THB|VND|IDR|MYR|JPY|CNY|RMB|KRW|RUB|UAH|KZT|GEL|MDL|RSD|BAM|MKD|ALL|ISK|CHF|SEK|NOK|DKK)\b|\b(?:pesos?|reais|rupees?|rand|lei|kr|Rs)\b)/i;
export function parseUsdAmounts(salary: string): number[] {
  const raw = String(salary ?? "");
  if (NON_USD_RE.test(raw)) return [];
  const head = raw.split(/[•|]/)[0];
  if (!/\$|\bUSD\b/i.test(head)) return [];
  const period = /\b(per hour|hourly|\/\s?hr|\/\s?hour)\b/i.test(head) ? 2080
    : /\b(per month|monthly|\/\s?mo|\/\s?month)\b/i.test(head) ? 12
    : /\b(per week|weekly|\/\s?wk|\/\s?week)\b/i.test(head) ? 52
    : /\b(per day|daily|\/\s?day)\b/i.test(head) ? 260 : 1;
  const num = "([\\d,]+(?:\\.\\d+)?)\\s*([kKmM])?";
  const out: number[] = [];
  const push = (digits: string, suffix?: string) => {
    let value = parseFloat(String(digits).replace(/,/g, ""));
    if (!Number.isFinite(value)) return;
    const s = (suffix || "").toLowerCase();
    if (s === "k") value *= 1_000;
    else if (s === "m") value *= 1_000_000;
    value *= period;
    if (value < 10_000 || value > 2_000_000) return;
    out.push(value);
  };
  // Range with trailing USD and no $ at all: "120k - 160k USD".
  const trailing = head.match(new RegExp(`${num}\\s*(?:-|–|—|to)\\s*${num}\\s*USD\\b`, "i"));
  if (trailing && !/\$/.test(head)) {
    push(trailing[1], trailing[2]); push(trailing[3], trailing[4]);
    return out;
  }
  const re = new RegExp(`(?:US\\$|\\$|USD)\\s*${num}|${num}\\s*USD\\b`, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(head))) {
    push(m[1] ?? m[3], m[2] ?? m[4]);
    // Bare range continuation: "$120k - 160k" (second figure has no $).
    const rest = head.slice(re.lastIndex);
    const cont = rest.match(new RegExp(`^\\s*(?:-|–|—|to)\\s*(?![\\$])${num}`, "i"));
    if (cont && !/^\s*(?:-|–|—|to)\s*USD\b/i.test(rest)) {
      push(cont[1], cont[2]);
      re.lastIndex += cont[0].length;
    }
  }
  return out;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export interface Benchmark {
  family: JobFamily;
  level: Level;
  count: number;
  low: number;
  median: number;
  high: number;
}

export interface BenchmarkResult {
  benchmarks: Benchmark[];
  /** Listings that contributed at least one usable USD figure. */
  sampleSize: number;
}

export function computeBenchmarks(rows: SalaryRow[]): BenchmarkResult {
  const buckets = new Map<string, number[]>();
  let sampleSize = 0;

  for (const row of rows) {
    if (!row.salary || !row.title) continue;
    const amounts = parseUsdAmounts(row.salary);
    if (amounts.length === 0) continue;
    const family = classifyFamily(row.title);
    if (!family) continue;
    const level = classifyLevel(row.title);
    // Use the midpoint of the published range as the listing's data point.
    const mid = (Math.min(...amounts) + Math.max(...amounts)) / 2;
    const key = `${family}|${level}`;
    const arr = buckets.get(key) ?? [];
    arr.push(mid);
    buckets.set(key, arr);
    sampleSize += 1;
  }

  const benchmarks: Benchmark[] = [];
  for (const [key, values] of buckets) {
    const [family, level] = key.split("|") as [JobFamily, Level];
    const sorted = [...values].sort((a, b) => a - b);
    benchmarks.push({
      family,
      level,
      count: sorted.length,
      low: percentile(sorted, 0.25),
      median: percentile(sorted, 0.5),
      high: percentile(sorted, 0.75),
    });
  }

  return { benchmarks, sampleSize };
}

export function findBenchmark(
  benchmarks: Benchmark[],
  family: JobFamily,
  level: Level
): Benchmark | undefined {
  return benchmarks.find((b) => b.family === family && b.level === level);
}

export function formatUsd(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return "—";
  return `$${Math.round(value / 1000).toLocaleString("en-US")}K`;
}
