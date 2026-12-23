// Owner-only founder/hiring-manager email enrichment via Monid.
// findpeople.so is Monid+Ploid's Free People API; the work-email tool
// runs under Monid's internal `sft` provider as /free/people/enrich:
// $0, 30 calls/day, 3 calls/minute (misses still count vs the cap).
// MONID_API_KEY lives only as a Cloudflare Pages secret. Every run is
// sent with maxCost:0 so a paid endpoint can never bill the wallet.
// Only the provider's verified flag may label an email 'verified'.
export const MAX_DAILY_EMAIL_CALLS = 30;
export const MONID_PROVIDER = 'sft';
export const MONID_ENDPOINT = '/free/people/enrich';

export function cleanTargets(input) {
  const list = Array.isArray(input?.targets) ? input.targets : [];
  const seen = new Set(), out = [];
  for (const t of list) {
    const company = String(t?.company || '').trim().slice(0, 120);
    const name = String(t?.name || '').trim().slice(0, 120);
    const domain = String(t?.domain || '').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!company || !name || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) continue;
    const key = `${company.toLowerCase()}|${name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ company, name, domain,
      role: t?.role === 'hiring_manager' ? 'hiring_manager' : 'founder',
      title: String(t?.title || '').trim().slice(0, 120) || null,
      slug: String(t?.slug || '').trim().slice(0, 120) || null,
      linkedin_url: /^https:\/\/(www\.)?linkedin\.com\/in\//.test(t?.linkedin_url || '') ? t.linkedin_url : null });
    if (out.length >= MAX_DAILY_EMAIL_CALLS) break;
  }
  return out;
}

/**
 * Default targets from the enrichment seed: contacts with no email yet.
 * LinkedIn-first for HR (Isaac, 2026-12-23): hiring managers before
 * founders, and within each role people with a LinkedIn URL first —
 * findpeopleEmails looks those up by LinkedIn URL alone.
 */
export function seedTargets(companies, exclude = new Set()) {
  const out = [];
  for (const [slug, c] of Object.entries(companies || {})) {
    const domain = String(c?.website_url || '').trim().toLowerCase()
      .replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0];
    if (!c?.company || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)) continue;
    for (const [role, list] of [['hiring_manager', c.hiring_managers], ['founder', c.founders]])
      for (const p of list || []) {
        if (!p?.name || p.email) continue;
        if (exclude.has(`${c.company.toLowerCase()}|${String(p.name).toLowerCase()}`)) continue;
        out.push({ company: c.company, name: p.name, domain, role,
          title: p.title || null, slug, linkedin_url: p.linkedin_url || null });
      }
  }
  const rank = (t) => (t.role === 'hiring_manager' ? 0 : 2) + (t.linkedin_url ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b));
}

function findEmail(node, domain, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null;
  const email = String(node.email || node.work_email || '').trim().toLowerCase();
  if (email.endsWith('@' + domain)) {
    const verified = node.verified === true || node.email_verified === true ||
      node.verification_status === 'verified' || node.status === 'verified';
    return { email, email_label: verified ? 'verified' : 'likely', source: 'findpeople.so via Monid' };
  }
  for (const v of Object.values(node)) {
    const hit = findEmail(v, domain, depth + 1);
    if (hit) return hit;
  }
  return null;
}

export function parseFindpeople(run, domain) {
  return findEmail(run?.result || run?.output || run?.data || run || {}, domain);
}

async function monid(env, method, path, body, fetchFn) {
  const r = await fetchFn(`https://api.monid.ai${path}`, {
    method, ...(AbortSignal.timeout ? { signal: AbortSignal.timeout(30000) } : {}),
    headers: { Authorization: `Bearer ${env.MONID_API_KEY}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok) {
    const detail = String(d?.message || d?.error || d?.details || '').slice(0, 300);
    const err = new Error(`Monid ${path} HTTP ${r.status}${d?.errorCode ? ' ' + d.errorCode : ''}${detail ? ': ' + detail : ''}`);
    err.status = r.status;
    throw err;
  }
  return d;
}

const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

/**
 * Inspect the pinned free endpoint (free call, confirms it still
 * exists), then run lookups with maxCost:0. `calls` counts attempts
 * that reached the provider (404 misses count vs Monid's daily cap;
 * a 429 does not, so it stops the batch without counting).
 */
export async function findpeopleEmails(env, targets, fetchFn = fetch) {
  if (!env.MONID_API_KEY) throw new Error('MONID_API_KEY not set');
  const endpoint = { provider: MONID_PROVIDER, endpoint: MONID_ENDPOINT };
  let inspect = null;
  try {
    inspect = await monid(env, 'POST', '/v1/inspect', endpoint, fetchFn);
  } catch (e) {
    return { endpoint: null, calls: 0, cost: 0,
      results: targets.map(t => ({ ...t, found: null, error: 'inspect_failed: ' + e.message })) };
  }
  const results = [];
  let calls = 0, cost = 0;
  for (const t of targets) {
    const [first, ...rest] = t.name.split(/\s+/);
    try {
      // Schema (inspect 2026-12-21): url alone, or firstName+lastName+
      // companyDomain; additionalProperties:false — extra fields 400.
      const input = t.linkedin_url
        ? { url: t.linkedin_url }
        : { firstName: first, lastName: rest.join(' '), companyDomain: t.domain };
      let run = await monid(env, 'POST', '/v1/run', { ...endpoint, maxCost: 0, input }, fetchFn);
      calls++;
      // Async providers return a run id to poll.
      for (let i = 0; i < 10 && /^(RUNNING|PENDING|QUEUED)$/i.test(run?.status || '') && (run.runId || run.id); i++) {
        await sleep(2000);
        run = await monid(env, 'GET', `/v1/runs/${run.runId || run.id}`, null, fetchFn);
      }
      cost += Number(run?.cost ?? run?.billedCost ?? run?.totalCost ?? 0) || 0;
      results.push({ ...t, found: parseFindpeople(run, t.domain) });
    } catch (e) {
      if (e.status === 429) { // rate limited: not counted, stop batch
        results.push({ ...t, found: null, error: 'rate_limited' });
        break;
      }
      if (e.status === 404) { calls++; results.push({ ...t, found: null, error: 'no_email_found' }); continue; }
      calls++;
      const timedOut = e.name === 'TimeoutError' || e.name === 'AbortError';
      results.push({ ...t, found: null, error: timedOut ? 'timeout' : String(e.message || e).slice(0, 160) });
    }
  }
  return { endpoint, calls, cost, results, inspect };
}
