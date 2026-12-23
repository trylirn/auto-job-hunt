// Owner-only HR-first enrichment via Treg (treg.to).
// Flow per company: treg.people.search (title "Human Resources") ->
// verify candidate (HR/people title + LinkedIn URL from Treg fields, or
// name on the company's own team/about page; LinkedIn is never scraped)
// -> treg.people.email.find with route verification. Unverified
// candidates are skipped BEFORE the paid email call (2026-12-23: only
// 17/220 verified, so spend must follow evidence, not precede it).
// Only verified work-domain emails are stored (gated to members at
// read time via gateContacts). TREG_API_KEY lives only as a Cloudflare
// Pages secret. Hard lifetime cap: $0.96 of the $1.00 signup credit (raised 2026-12-23, leftover-credit test, no top-up) —
// spend is ledgered in D1 by the caller and every call carries
// X-Treg-Route-Max-Cost so a single call cannot overshoot.
export const TREG_TOTAL_CAP_USD = 0.96;
export const TREG_MAX_COMPANIES_PER_RUN = 10;
// Tightened 2026-12-23 (was $0.01/call; actual routed cost averaged
// $0.0041/company, 3x projection). Search and email capped separately
// so the router must pick cheap providers or fail free.
export const TREG_SEARCH_MAX_USD = 0.0015;
export const TREG_EMAIL_MAX_USD = 0.0025;
export const TREG_PER_CALL_MAX_USD = TREG_EMAIL_MAX_USD;
export const TREG_PEOPLE_PER_COMPANY = 1;
export const TREG_CANDIDATES_PER_COMPANY = 3; // verify best of 3, email only 1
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
    // LinkedIn-first: prefer a known HR contact who has a LinkedIn URL
    // (from LinkedIn public search) so email.find can verify against it.
    const known=(c.hiring_managers||[]).filter(p=>p?.name&&!p.email)
      .sort((a,b)=>(b.linkedin_url?1:0)-(a.linkedin_url?1:0))[0];
    out.push({ company: c.company, domain, slug, known_hr: known?{name:known.name,title:known.title||null,linkedin_url:known.linkedin_url||null}:null });
  }
  // Companies whose known HR came from LinkedIn public search go first.
  return out.sort((a,b)=>(b.known_hr?.linkedin_url?1:0)-(a.known_hr?.linkedin_url?1:0));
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
    company_domain: domainOf(r?.company_domain || r?.current_company_domain || r?.company?.domain || '') || null,
    company_name: String(r?.company_name || r?.current_company || r?.company?.name || '').trim().slice(0, 120) || null,
  })).filter((p) => p.name && p.name.includes(' '));
}

const HR_TITLE = /human resources|\bhr\b|people (ops|operations|team|partner)|talent|recruit|hiring|chief people|head of people/i;
/** Evidence score from Treg fields alone (no LinkedIn scraping). */
export function verifyCandidate(p, co) {
  const signals = [];
  if (p.title && HR_TITLE.test(p.title)) signals.push('hr_title');
  if (p.linkedin_url) signals.push('linkedin_url');
  if (p.company_domain && p.company_domain === co.domain) signals.push('company_domain_match');
  if (p.company_name && p.company_name.toLowerCase() === co.company.toLowerCase()) signals.push('company_name_match');
  // Require HR title plus one corroborating signal, or domain+LinkedIn.
  const ok = (signals.includes('hr_title') && signals.length >= 2) ||
    (signals.includes('company_domain_match') && signals.includes('linkedin_url'));
  return { ok, signals };
}

/** Fallback: name on company's own team/about page (public site, not LinkedIn). */
export async function verifyOnCompanySite(p, co, fetchFn = fetch) {
  for (const path of ['/team', '/about', '/about-us', '/company/team', '/people']) {
    try {
      const res = await fetchFn(`https://${co.domain}${path}`, {
        ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(5000) } : {}),
        headers: { 'User-Agent': 'EplicantBot/1.0 (+https://eplicant.com)' } });
      if (!res.ok) continue;
      const text = (await res.text()).slice(0, 300000).toLowerCase();
      if (text.includes(p.name.toLowerCase())) return path;
    } catch { /* try next */ }
  }
  return null;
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
  const cap = (max) => Math.min(max, Math.max(0, remaining));
  for (let i = 0; i < companies.length; i++) {
    const co = companies[i];
    if (remaining < 0.002) { results.push({ ...co, people: [], error: 'budget_exhausted' }); continue; }
    try {
      let people;
      if (co.known_hr?.name) people = [{ ...co.known_hr, verification: ['seed_known_hr'] }];
      else {
        const search = await tregCall(env, 'treg.people.search',
          { company_domain: co.domain, title: 'Human Resources', limit: TREG_CANDIDATES_PER_COMPANY },
          cap(TREG_SEARCH_MAX_USD), fetchFn, { 'X-Treg-Route': 'flash' });
        spent += search.cost; remaining -= search.cost;
        const cands = parsePeopleSearch(search.body)
          .map((p) => ({ ...p, v: verifyCandidate(p, co) }))
          .sort((a, b) => b.v.signals.length - a.v.signals.length);
        people = [];
        for (const c of cands) {
          if (c.v.ok) { people = [{ ...c, verification: c.v.signals }]; break; }
          const onSite = await verifyOnCompanySite(c, co, fetchFn);
          if (onSite && c.v.signals.includes('hr_title')) {
            people = [{ ...c, verification: [...c.v.signals, 'company_site:' + onSite] }]; break;
          }
        }
        if (!people.length) {
          results.push({ ...co,
            people: cands.map((c) => ({ name: c.name, title: c.title, found: null, error: 'unverified_candidate_skipped', verification: c.v.signals })),
            error: cands.length ? 'no_verified_hr_candidate' : 'no_hr_people_found' });
          continue;
        }
      }
      const found = [];
      for (const p of people) {
        if (remaining < 0.001) break;
        try {
          const r = await tregCall(env, 'treg.people.email.find',
            { full_name: p.name, domain: co.domain, ...(p.linkedin_url ? { linkedin_url: p.linkedin_url } : {}) }, cap(TREG_EMAIL_MAX_USD), fetchFn,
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
      if (e.status === 429 || e.status === 402) {
        for (const rest of companies.slice(i + 1))
          results.push({ ...rest, people: [], error: 'not_attempted_rate_limited' });
        break;
      }
    }
  }
  return { results, spent_usd: Math.round(spent * 1e6) / 1e6, remaining_usd: Math.round(remaining * 1e6) / 1e6 };
}
