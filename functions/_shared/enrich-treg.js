// Owner-only HR + founder enrichment via Treg Free (treg.to/free,
// verified 2026-12-28). Existing teams automatically get free calls
// with the same key: 350 free calls/day total, 50/hour, People tools
// 30 calls/day PER ENDPOINT (900/month each), reset 00:00 UTC. A
// :free call stops at its limit and never becomes paid. So 5,000 HR
// + 5,000 founder checks do NOT fit one month: people.search and
// email.find are each capped at 900/month shared across both roles.
// Flow per company: treg.people.search:free -> verify candidate
// (role title + corroborating signal; LinkedIn is never scraped)
// -> treg.people.email.find:free (single identity variant only:
// linkedin_url alone, else full_name+domain; NO X-Treg-Route-Verify
// or Max-Cost:0 headers on :free calls — that paid-era combo 422'd
// all 20 test calls 2026-12-28). Unverified hits are checked with
// the separate treg.people.email.verify:free endpoint (own 30/day).
// Only verified work-domain emails
// are stored as verified (gated to members at read time); a verified
// candidate with no verified email is still stored as name/title/
// LinkedIn. TREG_API_KEY lives only as a Cloudflare Pages secret.
// Zero-cost guard: any reported charge aborts the run.
export const TREG_TOTAL_CAP_USD = 0;
export const TREG_MAX_COMPANIES_PER_RUN = 15;
export const TREG_FREE_DAILY_PER_ENDPOINT = 30;
export const TREG_SEARCH_MAX_USD = 0;
export const TREG_EMAIL_MAX_USD = 0;
export const TREG_PER_CALL_MAX_USD = 0;
export const TREG_PEOPLE_PER_COMPANY = 1;
export const TREG_CANDIDATES_PER_COMPANY = 3; // verify best of 3, email only 1
// Cheapest-route unit prices (Treg catalog 2026-12-22): people.search
// from $0.00038/result (Icypeas), email.find from $0.00099/success.
// Misses/empty pages are free, so projected = 100%-hit worst case.
export const TREG_SEARCH_USD = 0.00038;
export const TREG_EMAIL_USD = 0.00099;
export const tregProjectedUsd = (n, knownNames = 0) =>
  Math.round(((n - knownNames) * TREG_SEARCH_USD + n * TREG_EMAIL_USD) * 1e6) / 1e6;

/** D1 overload is transient (shared DB, 10s resource window): retry
 *  with backoff instead of failing the whole enrichment request.
 *  2026-12-28 retest died at parse stage on exactly this error while
 *  ATS ingest / sitemap traffic shared the same D1. */
export const isD1Overload = (e) =>
  /D1.*overloaded|too many resources consumed/i.test(String(e?.message || e || ''));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function withD1Retry(fn, { attempts = 5, baseMs = 1200, sleepFn = sleep } = {}) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); } catch (e) {
      last = e;
      if (!isD1Overload(e) || i === attempts - 1) throw e;
      await sleepFn(baseMs * 2 ** i); // 1.2s, 2.4s, 4.8s, 9.6s — outlasts D1's 10s window (2026-12-29 store_results overload)
    }
  }
  throw last;
}

const domainOf = (v) => String(v || '').trim().toLowerCase()
  .replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];

/** Yield score: verified-email finds are plausible at smaller,
 *  currently-hiring companies with a named non-exec HR/founder.
 *  Chief People Officers at huge companies (Elastic/Affirm/Brex/
 *  Coinbase/Mozilla in the 2026-12-28 retest) yielded 0/5. */
export function tregTargetScore(c, known, role = 'hr', liveJobs = null) {
  let score = 0;
  const title = String(known?.title || '');
  if (known?.linkedin_url) score += 40;
  else if (known?.name) score += 15;
  if (/chief|\bsvp\b|\bevp\b|vice president|\bvp\b/i.test(title)) score -= 35;
  else if (/head of|director|manager|recruit|talent|people ops|people operations/i.test(title)) score += 20;
  if (role === 'founder' && /founder/i.test(title)) score += 10;
  const src = String(c?.source || '');
  if (/overnight|linkedin-first/i.test(src)) score += 15; // researched smaller hiring cos
  else if (/wikidata/i.test(src)) score -= 10; // large listed-company seed
  if (/firstname pattern/i.test(String(known?.source || ''))) score += 10; // small-company pattern
  if (liveJobs != null) {
    if (liveJobs >= 1 && liveJobs <= 20) score += 25; // currently hiring, small
    else if (liveJobs <= 100) score += 10;
    else if (liveJobs > 300) score -= 20; // huge employer
    else if (liveJobs === 0) score -= 5;
  }
  return score;
}

/** Companies from the enrichment seed with a domain but no verified
 *  email yet for `role`, best verified-email yield first. `hiring`
 *  maps lowercase company name -> live job count (optional). */
export function tregSeedCompanies(companies, exclude = new Set(), role = 'hr', hiring = {}) {
  const key = role === 'founder' ? 'founders' : 'hiring_managers';
  const out = [];
  for (const [slug, c] of Object.entries(companies || {})) {
    const domain = domainOf(c?.website_url);
    if (!c?.company || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) continue;
    if (exclude.has(c.company.toLowerCase())) continue;
    if ((c[key] || []).some((p) => p?.email && p?.email_label === 'verified')) continue;
    const known=(c[key]||[]).filter(p=>p?.name&&!(p.email&&p.email_label==='verified'))
      .sort((a,b)=>(b.linkedin_url?1:0)-(a.linkedin_url?1:0))[0];
    const liveJobs = hiring[c.company.toLowerCase()] ?? null;
    out.push({ company: c.company, domain, slug, live_jobs: liveJobs,
      score: tregTargetScore(c, known, role, liveJobs),
      known_hr: known?{name:known.name,title:known.title||null,linkedin_url:known.linkedin_url||null}:null });
  }
  return out.map((c,i)=>[c,i]).sort((a,b)=>b[0].score-a[0].score || a[1]-b[1]).map(([c])=>c);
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
const FOUNDER_TITLE = /founder|co-founder|chief executive|\bceo\b|owner/i;
/** Evidence score from Treg fields alone (no LinkedIn scraping). */
export function verifyCandidate(p, co, role = 'hr') {
  const signals = [];
  const titleRe = role === 'founder' ? FOUNDER_TITLE : HR_TITLE;
  if (p.title && titleRe.test(p.title)) signals.push('hr_title');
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

/** Work-domain email candidate from email.find, verified or not.
 *  Official output fields (treg.to/free/people-search-api, 28 Dec
 *  2026): email, confidence, first_name, last_name, verified. The
 *  finder flag alone is NOT proof: Treg's own run had finder
 *  verified=true but verifier catch_all. Capture confidence/status
 *  so a discarded candidate is diagnosable, not silent. */
export function parseEmailCandidate(body, domain) {
  const o = body?.output || body?.data || body || {};
  const email = String(o.email || o.work_email || '').trim().toLowerCase();
  if (!email.endsWith('@' + domain)) return null;
  const verified = o.verified === true || o.email_verified === true ||
    o.verification_status === 'verified' || o.status === 'verified';
  const confidence = Number(o.confidence);
  return { email, verified,
    confidence: Number.isFinite(confidence) ? confidence : null,
    status: String(o.status || o.verification_status || '').toLowerCase() || null };
}
/** email.verify:free verdict detail: valid / catch_all / invalid /
 *  unknown etc. Only valid may label an email verified; catch_all
 *  means the domain accepts any address, so the candidate is at
 *  best Likely — never verified, never silently dropped. */
export function parseEmailVerifyDetail(body) {
  const o = body?.output || body?.data || body || {};
  const status = String(o.status || '').toLowerCase() || null;
  const score = Number(o.score);
  return { valid: o.valid === true || status === 'valid' || status === 'verified',
    status, score: Number.isFinite(score) ? score : null };
}
export function parseEmailVerify(body) {
  return parseEmailVerifyDetail(body).valid;
}
/** Normalised LinkedIn /in/ URL or null (seed may carry ca./au. hosts). */
export function cleanLinkedinUrl(u) {
  const m = String(u || '').trim().match(/^https:[/][/](?:www[.]|[a-z]{2}[.])?linkedin[.]com[/]in[/]([^/?#\s]+)/i);
  return m ? `https://www.linkedin.com/in/${m[1]}` : null;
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
  return { email, email_label: 'verified', source: 'Treg Free (people.search:free + verified email.find:free)' };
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
      ...(id.endsWith(':free') ? {} : { 'X-Treg-Route-Max-Cost': String(maxCost) }), ...extraHeaders },
    body: JSON.stringify(data),
  });
  const body = await res.json().catch(() => null);
  const cost = costUsd(res, body);
  if (cost > 0) { const err = new Error(`Treg ${id} charged $${cost} on a :free call — aborting, no paid calls authorised`); err.status = 402; err.cost = cost; throw err; }
  if (!res.ok) {
    const detail = typeof body?.error === 'string' ? body.error
      : (body?.error?.message || body?.error?.code || body?.message || body?.detail || (body ? JSON.stringify(body) : ''));
    const err = new Error(`Treg ${id} HTTP ${res.status}: ${String(detail).slice(0, 160)}`);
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
export async function tregHrEnrich(env, companies, budgetUsd, fetchFn = fetch, role = 'hr', opts = {}) {
  if (!env.TREG_API_KEY) throw new Error('TREG_API_KEY not set');
  let remaining = 1; // free calls only; budgetUsd kept for caller compat
  const calls = { search: 0, email: 0, verify: 0 };
  // Ledger each call BEFORE it is made (opts.onCall): a 422/429 still
  // consumes Treg quota, and a later throw must not lose the count.
  const ledger = async (ep) => { calls[ep]++; if (opts.onCall) await opts.onCall(ep); };
  let spent = 0;
  const results = [];
  const cap = (max) => Math.min(max, Math.max(0, remaining));
  for (let i = 0; i < companies.length; i++) {
    const co = companies[i];
    // Pace multi-company runs so ledger/store writes do not pile into
    // D1's 10s resource window alongside ingest/sitemap traffic.
    if (i > 0 && (opts.paceMs ?? 1200) > 0) await (opts.sleepFn || sleep)(opts.paceMs ?? 1200);
    if (calls.search + calls.email >= 50) { results.push({ ...co, people: [], error: 'not_attempted_hourly_cap' }); continue; }
    try {
      let people;
      if (co.known_hr?.name) people = [{ ...co.known_hr, verification: ['seed_known_hr'] }];
      else {
        await ledger('search');
        const search = await tregCall(env, 'treg.people.search:free',
          { company_domain: co.domain, title: role === 'founder' ? 'Founder' : 'Human Resources', limit: TREG_CANDIDATES_PER_COMPANY },
          0, fetchFn, {});
        spent += search.cost; remaining -= search.cost;
        const cands = parsePeopleSearch(search.body)
          .map((p) => ({ ...p, v: verifyCandidate(p, co, role) }))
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
            error: cands.length ? 'no_verified_candidate' : 'no_people_found' });
          continue;
        }
      }
      const found = [];
      for (const p of people) {
        try {
          await ledger('email');
          const li = cleanLinkedinUrl(p.linkedin_url);
          // full_name+domain always (Treg's documented free workflow):
          // LinkedIn-only loses the domain constraint and a wrong-
          // domain hit was discarded silently as no_verified_email.
          const r = await tregCall(env, 'treg.people.email.find:free',
            { full_name: p.name, domain: co.domain }, 0, fetchFn, {});
          spent += r.cost; remaining -= r.cost;
          const cand = parseEmailCandidate(r.body, co.domain);
          // Verify EVERY candidate, even finder-verified (Treg docs:
          // finder verified can still be verifier catch_all). Only a
          // valid verdict labels verified; catch_all/unknown keeps
          // the candidate as Likely (same tier as Monid), invalid
          // drops it. Diagnostics ride along either way.
          let hit = null, diag = { finder_email: !!cand,
            finder_verified: cand?.verified ?? null,
            confidence: cand?.confidence ?? null, verify_status: null };
          if (cand) {
            await ledger('verify');
            const v = await tregCall(env, 'treg.people.email.verify:free', { email: cand.email }, 0, fetchFn, {});
            spent += v.cost; remaining -= v.cost;
            const verdict = parseEmailVerifyDetail(v.body);
            diag.verify_status = verdict.status;
            if (verdict.valid)
              hit = { email: cand.email, email_label: 'verified', source: 'Treg Free (email.find:free + email.verify:free valid)' };
            else if (verdict.status !== 'invalid')
              hit = { email: cand.email, email_label: 'likely',
                source: `Treg Free (email.find:free candidate, verify ${verdict.status || 'unknown'} — not confirmed)` };
          }
          found.push({ ...p, linkedin_url: li || p.linkedin_url || null, found: hit,
            diag, error: hit ? null : (cand ? 'candidate_invalid' : 'no_email_found') });
        } catch (e) {
          if (isD1Overload(e)) throw e; // ledger failed: no call made, stop batch, don't burn attempt
          spent += e.cost || 0; remaining -= e.cost || 0;
          const timedOut = e?.name === 'TimeoutError' || e?.name === 'AbortError' || /timed? ?out|aborted/i.test(String(e?.message || e));
          found.push({ ...p, found: null, error: timedOut ? 'treg_timeout' : String(e.message || e).slice(0, 160) });
          if (e.status === 429 || e.status === 402) break;
        }
      }
      results.push({ ...co, people: found, error: people.length ? null : 'no_people_found' });
    } catch (e) {
      spent += e.cost || 0; remaining -= e.cost || 0;
      const d1 = isD1Overload(e);
      results.push({ ...co, people: [], error: d1 ? 'd1_overloaded' : String(e.message || e).slice(0, 160) });
      if (e.status === 429 || e.status === 402 || d1) {
        for (const rest of companies.slice(i + 1))
          results.push({ ...rest, people: [], error: d1 ? 'not_attempted_d1_overloaded' : 'not_attempted_rate_limited' });
        break;
      }
    }
  }
  return { results, calls, spent_usd: Math.round(spent * 1e6) / 1e6, remaining_usd: 0 };
}
