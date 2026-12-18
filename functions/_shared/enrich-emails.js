// Owner-only founder/hiring-manager email enrichment via Monid / findpeople.so.
// MONID_API_KEY lives only as a Cloudflare Pages secret, so lookups run
// server-side. Free tier: 30 email calls/day — enforced in D1 by caller.
// Only findpeople's verified flag may label an email 'verified'.
export const MAX_DAILY_EMAIL_CALLS = 30;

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

export function parseFindpeople(run, domain) {
  const res = run?.result || run?.output || run?.data || run || {};
  const inner = res.data && typeof res.data === 'object' ? res.data : res;
  const email = String(inner.email || inner.work_email || '').trim().toLowerCase();
  if (!email || !email.endsWith('@' + domain)) return null;
  const verified = inner.verified === true || inner.email_verified === true ||
    inner.verification_status === 'verified' || inner.status === 'verified';
  return { email, email_label: verified ? 'verified' : 'likely', source: 'findpeople.so via Monid' };
}

async function monidPost(env, path, body, fetchFn) {
  const r = await fetchFn(`https://api.monid.ai${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.MONID_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error(`Monid ${path} HTTP ${r.status}`);
  return d;
}

/** Discover the free findpeople email endpoint once, then run lookups. */
export async function findpeopleEmails(env, targets, fetchFn = fetch) {
  if (!env.MONID_API_KEY) throw new Error('MONID_API_KEY not set');
  const disc = await monidPost(env, '/v1/discover',
    { query: 'findpeople free people enrich work email verified' }, fetchFn);
  const list = disc?.results || disc?.endpoints || disc?.data || [];
  const ep = list.find(e => /free\/people\/enrich/.test(JSON.stringify(e))) ||
             list.find(e => /email/i.test(JSON.stringify(e)));
  if (!ep?.provider || !(ep.endpoint || ep.path))
    return { endpoint: null, calls: 0, results: targets.map(t => ({ ...t, found: null, error: 'endpoint_not_found' })) };
  const endpoint = { provider: ep.provider, endpoint: ep.endpoint || ep.path };
  const results = [];
  for (const t of targets) {
    const [first, ...rest] = t.name.split(/\s+/);
    try {
      const run = await monidPost(env, '/v1/run', { ...endpoint, input: {
        name: t.name, first_name: first, last_name: rest.join(' '),
        domain: t.domain, company_domain: t.domain, company: t.company,
        ...(t.linkedin_url ? { linkedin_url: t.linkedin_url } : {}),
      } }, fetchFn);
      results.push({ ...t, found: parseFindpeople(run, t.domain) });
    } catch (e) {
      results.push({ ...t, found: null, error: String(e.message || e).slice(0, 160) });
    }
  }
  return { endpoint, calls: targets.length, results };
}
