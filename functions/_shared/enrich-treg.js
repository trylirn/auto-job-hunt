// Owner-only HR-first enrichment via Treg (treg.to).
// Flow per company: treg.people.search (title "Human Resources") ->
// treg.people.email.find with route verification for each person.
// Only verified work-domain emails are stored (gated to members at
// read time via gateContacts). TREG_API_KEY lives only as a Cloudflare
// Pages secret. Hard lifetime cap: $0.90 of the $1.00 signup credit —
// spend is ledgered in D1 by the caller and every call carries
// X-Treg-Route-Max-Cost so a single call cannot overshoot.
export const TREG_TOTAL_CAP_USD = 0.90;
export const TREG_MAX_COMPANIES_PER_RUN = 10;
export const TREG_PER_CALL_MAX_USD = 0.01;
export const TREG_PEOPLE_PER_COMPANY = 1;
// Cheapest-route unit prices (Treg catalog 2026-12-22): people.search
// from $0.00038/result (Icypeas), email.find from $0.00099/success.
// Misses/empty pages are free, so projected = 100%-hit worst case.
export const TREG_SEARCH_USD = 0.00038;
export const TREG_EMAIL_USD = 0.00099;
export const tregProjectedUsd = (n, knownNames = 0) =>
  Math.round(((n - knownNames) * TREG_SEARCH_USD + n * TREG_EMAIL_USD) * 1e6) / 1e6;

const domainOf = (v) => String(v || '').trim().toLowerCase()
  .replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

/** Companies from the enrichment seed with a domain but no HR email yet. */
export function tregSeedCompanies(companies, exclude = new Set()) {
  const out = [];
  for (const [slug, c] of Object.entries(companies || {})) {
    const domain = domainOf(c?.website_url);
    if (!c?.company || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) continue;
    if (exclude.has(c.company.toLowerCase())) continue;
    if ((c.hiring_managers || []).some((p) => p?.email)) continue;
    const known=(c.hiring_managers||[]).find(p=>p?.name&&!p.email);
    out.push({ company: c.company, domain, slug, known_hr: known?{name:known.name,title:known.title||null,linkedin_url:known.linkedin_url||null}:null });
  }
  return out;
}

export function cleanTregCompanies(input) {
  const list = Array.isArray(input?.companies) ? input.companies : [];
  const seen = new Set(), out = [];
  for (const t of list) {
    const company = String(t?.company || '').trim().slice(0, 120);
    const domain = domainOf(t?.domain);
    if (!company || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) continue;
    const key = company.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ company, domain, slug: String(t?.slug || '').trim().slice(0, 120) || null });
    if (out.length >= TREG_MAX_COMPANIES_PER_RUN) break;
  }
  return out;
}

function rowsOf(body) {
  const cands = [body?.output, body?.results, body?.people, body?.data,
    body?.output?.results, body?.output?.people, body?.data?.results];
  for (const c of cands) if (Array.isArray(c)) return c;
  return [];
}

export function parsePeopleSearch(body) {
  return rowsOf(body).map((r) => ({
    name: String(r?.full_name || r?.name || '').trim().slice(0, 120),
    title: String(r?.title || r?.job_title || r?.headline || '').trim().slice(0, 120) || null,
    linkedin_url: /^https:\/\/(www\.)?linkedin\.com\/in\//.test(r?.linkedin_url || r?.linkedin || '')
      ? (r.linkedin_url || r.linkedin) : null,
  })).filter((p) => p.name && p.name.includes(' '));
}

/** Verified work-domain email only; anything else is dropped. */
export function parseVerifiedEmail(body, domain) {
  const o = body?.output || body?.data || body || {};
  const email = String(o.email || o.work_email || '').trim().toLowerCase();
  if (!email.endsWith('@' + domain)) return null;
  const verified = o.verified === true || o.email_verified === true ||
    o.verification_status === 'verified' || o.status === 'verified' ||
    o.verification?.status === 'verified' || o.verification?.deliverable === true;
  if (!verified) return null;
  return { email, email_label: 'verified', source: 'Treg (people.search + verified email.find)' };
}

function costUsd(res, body) {
  const micro = Number(res.headers?.get?.('x-treg-cost-micro'));
  if (Number.isFinite(micro) && micro > 0) return micro / 1e6;
  const usd = Number(body?.cost_usd ?? body?._treg?.cost_usd ?? body?.cost);
  return Number.isFinite(usd) && usd > 0 ? usd : 0;
}

async function tregCall(env, id, data, maxCost, fetchFn, extraHeaders = {}) {
  const res = await fetchFn(`https://treg.to/call/${id}`, {
    method: 'POST',
    ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(30000) } : {}),
    headers: { 'X-Treg-Token': env.TREG_API_KEY, 'Content-Type': 'application/json',
      'X-Treg-Route-Max-Cost': String(maxCost), ...extraHeaders },
    body: JSON.stringify(data),
  });
  const body = await res.json().catch(() => null);
  const cost = costUsd(res, body);
  if (!res.ok) {
    const err = new Error(`Treg ${id} HTTP ${res.status}: ${String(body?.error || body?.message || '').slice(0, 160)}`);
    err.status = res.status; err.cost = cost;
    throw err;
  }
  return { body, cost };
}

/**
 * Run HR-first enrichment for `companies`, never spending past
 * `budgetUsd` (caller passes cap minus ledgered spend). Returns
 * per-company results + actual spend for the D1 ledger.
 */
export async function tregHrEnrich(env, companies, budgetUsd, fetchFn = fetch) {
  if (!env.TREG_API_KEY) throw new Error('TREG_API_KEY not set');
  let remaining = Math.min(budgetUsd, TREG_TOTAL_CAP_USD);
  let spent = 0;
  const results = [];
  const cap = () => Math.min(TREG_PER_CALL_MAX_USD, Math.max(0, remaining));
  for (const co of companies) {
    if (remaining < 0.002) { results.push({ ...co, people: [], error: 'budget_exhausted' }); continue; }
    try {
      let people;
      if (co.known_hr?.name) people = [co.known_hr]; // seed name: skip paid search
      else {
        const search = await tregCall(env, 'treg.people.search',
          { company_domain: co.domain, title: 'Human Resources', limit: 1 }, cap(), fetchFn,
          { 'X-Treg-Route': 'flash' });
        spent += search.cost; remaining -= search.cost;
        people = parsePeopleSearch(search.body).slice(0, TREG_PEOPLE_PER_COMPANY);
      }
      const found = [];
      for (const p of people) {
        if (remaining < 0.001) break;
        try {
          const r = await tregCall(env, 'treg.people.email.find',
            { full_name: p.name, domain: co.domain }, cap(), fetchFn,
            { 'X-Treg-Route-Verify': 'true' });
          spent += r.cost; remaining -= r.cost;
          const hit = parseVerifiedEmail(r.body, co.domain);
          found.push({ ...p, found: hit, error: hit ? null : 'no_verified_email' });
        } catch (e) {
          spent += e.cost || 0; remaining -= e.cost || 0;
          found.push({ ...p, found: null, error: String(e.message || e).slice(0, 160) });
          if (e.status === 429 || e.status === 402) break;
        }
      }
      results.push({ ...co, people: found, error: people.length ? null : 'no_hr_people_found' });
    } catch (e) {
      spent += e.cost || 0; remaining -= e.cost || 0;
      results.push({ ...co, people: [], error: String(e.message || e).slice(0, 160) });
      if (e.status === 429 || e.status === 402) break;
    }
  }
  return { results, spent_usd: Math.round(spent * 1e6) / 1e6, remaining_usd: Math.round(remaining * 1e6) / 1e6 };
}
