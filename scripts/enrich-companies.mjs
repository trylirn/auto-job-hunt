#!/usr/bin/env node
// Enrich ALL Eplicant companies. HR order (Isaac, 2026-12-23): LinkedIn
// public search FIRST (scripts/linkedin-hr-search.mjs --queries/--apply,
// run by the daily agent in a public search engine; no LinkedIn fetching,
// login or scraping), THEN other free sources here: Wikidata (founders/HQ/
// official site/LinkedIn, domain-verified) + company websites (published
// LinkedIn/careers/emails/address). LinkedIn-found HR records in the seed
// are preserved and never overwritten by the website crawl. Optional findpeople.so via Monid when
// MONID_API_KEY is in the local env (30 free email calls/day; only its
// verified flag => 'verified'). When the key lives only as a Cloudflare
// secret, use the owner-only /api/admin/enrich-emails endpoint instead.
// Emails: work-domain only. 'published' = on company site. 'likely' =
// pattern evidenced by other published addresses on the same domain.
// Usage: node scripts/enrich-companies.mjs [--limit N] [--offset N]
import { readFileSync, writeFileSync } from 'node:fs';
import { extractHiringManagers } from './hiring-managers.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? +process.argv[i + 1] : d; };
const limit = arg('--limit', Infinity), offset = arg('--offset', 0);
const onlyIdx = process.argv.indexOf('--only');
const only = (onlyIdx > -1 ? process.argv[onlyIdx+1]||'' : '').split(',').filter(Boolean);
const slugify = s => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const UA = { 'User-Agent': 'EplicantBot/1.0 (+https://eplicant.com/companies)' };
const get = async (u, t = 8000) => { try { const r = await fetch(u, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(t) }); return r.ok ? { url: r.url, text: (await r.text()).slice(0, 900000) } : null; } catch { return null; } };
const jget = async (u, t) => { const r = await get(u, t); try { return r ? JSON.parse(r.text) : null; } catch { return null; } };
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };

// Fetch every company page (API defaults to top 1000; board has more).
const companies = [];
const seenSlugs = new Set();
for (let pageOffset = 0; ; pageOffset += 1000) {
  // Directory pages build the full 10k+ company list server-side and can
  // take >8s; give them room. With --only, stop paging once every target
  // slug is found (batch is jobs-desc, so targets sit in early pages).
  const page = (await jget(`https://eplicant.com/api/companies?limit=1000&offset=${pageOffset}`, 90000))?.companies ?? [];
  const fresh = page.filter(c => !seenSlugs.has(c.slug) && seenSlugs.add(c.slug));
  companies.push(...fresh);
  if (page.length < 1000 || !fresh.length) break;
  if (only.length && only.every(s => seenSlugs.has(s))) break;
}
if (!companies.length) { console.error('No companies from API'); process.exit(1); }
const seedPath = new URL('../functions/_shared/company-enrichment.json', import.meta.url);
const seed = JSON.parse(readFileSync(seedPath));
seed.companies ??= {};

function domainOf(co) {
  const prev = seed.companies[co.slug || slugify(co.company)];
  const fromLogo = (co.company_logo || '').match(/[?&]domain=([^&]+)/)?.[1];
  const logoDomain = fromLogo && decodeURIComponent(fromLogo);
  // Logo/ATS domain wins: a stale wrong-entity website must not self-confirm.
  return logoDomain || host(co.website_url) || host(prev?.website_url) || null;
}

const entityCache = new Map();
async function entity(id){ if(!entityCache.has(id)) entityCache.set(id,(await jget(`https://www.wikidata.org/wiki/Special:EntityData/${id}.json`))?.entities?.[id]||null); return entityCache.get(id); }
async function wikidata(name, domain) {
  const queries=[name, `${name} company`, domain?domain.split('.')[0]:null].filter(Boolean);
  const seen=new Set();
  for(const query of queries){
  const s = await jget(`https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(query)}&language=en&format=json&limit=10`);
  for (const hit of s?.search || []) {
    if(seen.has(hit.id)) continue; seen.add(hit.id);
    const ent = await entity(hit.id);
    if (!ent) continue;
    const claim = p => (ent.claims?.[p] || []).map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
    const sites = claim('P856').map(v => typeof v === 'string' ? v : v?.url).filter(Boolean);
    if (!domain || !sites.some(u => { const h = host(u); return h && (h === domain || h.endsWith('.' + domain) || domain.endsWith('.' + h)); })) continue;
    const founders = [], excluded = [];
    for (const f of claim('P112').slice(0, 6)) {
      if (!f.id) continue;
      const fe = await entity(f.id);
      if (fe?.claims?.P570?.length) { excluded.push(fe?.labels?.en?.value); continue; } // deceased
      const p31=(fe?.claims?.P31||[]).map(c=>c.mainsnak?.datavalue?.value?.id).filter(Boolean);
      if (p31.length && !p31.includes('Q5')) { excluded.push(fe?.labels?.en?.value); continue; } // not a human (e.g. corporate founder)
      const li = fe?.claims?.P6634?.[0]?.mainsnak?.datavalue?.value;
      if (fe?.labels?.en?.value) founders.push({ name: fe.labels.en.value, title: 'Founder', linkedin_url: li ? `https://www.linkedin.com/in/${li}` : null, email: null, email_label: null, source: 'wikidata' });
    }
    let city = null, country = null;
    const hq = claim('P159')[0]?.id;
    if (hq) {
      const he = await entity(hq);
      city = he?.labels?.en?.value || null;
      const cid = he?.claims?.P17?.[0]?.mainsnak?.datavalue?.value?.id;
      if (cid) country = (await entity(cid))?.labels?.en?.value || null;
    }
    const cli = claim('P4264')[0];
    return { website_url: sites[0] || null, founders, excluded, city, country, linkedin_url: cli ? `https://www.linkedin.com/company/${cli}` : null };
  }
  }
  return null;
}

async function crawl(site) {
  const out = { linkedin_url: null, careers_url: null, office_address: null, emails: [], founderLinks: {}, hiringManagers: [] };
  if (!site) return out;
  let base; try { base = new URL(site); } catch { return out; }
  for (const path of ['/', '/about', '/team', '/about-us', '/leadership', '/contact', '/careers']) {
    const page = await get(new URL(path, base).href); if (!page) continue;
    const html = page.text;
    out.linkedin_url ??= html.match(/https?:\/\/(?:www\.)?linkedin\.com\/company\/[A-Za-z0-9\-_%]+/)?.[0] || null;
    if (!out.careers_url) { const m = html.match(/href=["']([^"']*(?:careers|jobs)[^"']*)["']/i); if (m) try { out.careers_url = new URL(m[1], page.url).href; } catch {} }
    if (/careers|jobs/.test(path)) out.careers_url ??= page.url;
    for (const m of html.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)) out.emails.push(m[0].toLowerCase().replace(/\.$/, ''));
    const addr = html.match(/"streetAddress"\s*:\s*"([^"]+)"[\s\S]{0,300}?"addressLocality"\s*:\s*"([^"]+)"(?:[\s\S]{0,200}?"addressCountry"\s*:\s*"?([A-Za-z ]+)"?)?/);
    if (addr && !out.office_address) out.office_address = { address: [addr[1], addr[2], addr[3]].filter(Boolean).join(', '), city: addr[2], country: addr[3] || null };
    for (const m of html.matchAll(/href=["'](https?:\/\/(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+)["'][^>]*>([^<]{2,60})</gi))
      out.founderLinks[m[2].trim().toLowerCase()] = m[1];
    // Hiring/talent/people leaders named with their title on own pages.
    for (const hm of extractHiringManagers(html, page.url))
      if (!out.hiringManagers.some(x => x.name.toLowerCase() === hm.name.toLowerCase()))
        out.hiringManagers.push(hm);
  }
  out.emails = [...new Set(out.emails)];
  return out;
}

// Monid/findpeople: discover once (free), then <=30 run calls.
let monidEndpoint = null, monidCalls = 0;
async function findpeopleEmail(name, domain) {
  if (!process.env.MONID_API_KEY || monidCalls >= 30) return null;
  const H = { Authorization: `Bearer ${process.env.MONID_API_KEY}`, 'Content-Type': 'application/json' };
  const post = async (p, b) => { try { const r = await fetch(`https://api.monid.ai${p}`, { method: 'POST', headers: H, body: JSON.stringify(b) }); return r.ok ? await r.json() : null; } catch { return null; } };
  if (!monidEndpoint) {
    const disc = await post('/v1/discover', { query: 'findpeople free people enrich work email verified' });
    const list = disc?.results || disc?.endpoints || disc?.data || [];
    const ep = list.find(e => /free\/people\/enrich/.test(JSON.stringify(e))) || list.find(e => /email/i.test(JSON.stringify(e)));
    if (!ep) { monidCalls = 30; return null; }
    monidEndpoint = { provider: ep.provider, endpoint: ep.endpoint || ep.path };
  }
  monidCalls++;
  const [first, ...rest] = name.split(' ');
  const run = await post('/v1/run', { ...monidEndpoint, input: { name, first_name: first, last_name: rest.join(' '), domain, company_domain: domain } });
  const res = run?.result || run?.output || run?.data || run;
  const email = res?.email || res?.work_email || res?.data?.email;
  if (email && email.toLowerCase().endsWith('@' + domain))
    return { email: email.toLowerCase(), email_label: (res.verified || res.email_verified || res.data?.verified) ? 'verified' : 'likely', source: 'findpeople.so via Monid' };
  return null;
}

const badUrl=u=>!u||/\.(css|js|png|jpe?g|svg|ico)(\?|$)/i.test(u)||/(twitter\.com|x\.com|facebook\.com|instagram\.com|-static\.net)/i.test(u);
const domainOk=(u,domain)=>{const h=host(u);return !!h&&!!domain&&(h===domain||h.endsWith('.'+domain)||domain.endsWith('.'+h)||/^(about|jobs|careers)\./.test(h)&&h.split('.').slice(-2).join('.')===domain.split('.').slice(-2).join('.'));};
const mergeFounders = (oldF = [], newF = []) => {
  const by = new Map(oldF.map(f => [f.name.toLowerCase(), { ...f }]));
  for (const f of newF) { const k = f.name.toLowerCase(); by.set(k, { ...by.get(k), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v != null)) }); }
  return [...by.values()];
};

async function enrich(co) {
  const slug = co.slug || slugify(co.company), prev = seed.companies[slug] || {};
  const domain = domainOf(co);
  const wd = await wikidata(co.company, domain);
  const site = [prev.website_url, wd?.website_url].find(u=>u&&!badUrl(u)&&domainOk(u,domain)) || (domain ? `https://${domain}` : null);
  const web = await crawl(site);
  const founders = mergeFounders(prev.founders, wd?.founders).filter(f=>!(wd?.excluded||[]).includes(f.name)&&!/\b(foundation|inc\.?|llc|corporation|company)$/i.test(f.name));
  // Existing (LinkedIn-first) HR records win over website-crawl duplicates.
  const hiring_managers = mergeFounders(web.hiringManagers, prev.hiring_managers)
    .filter(h => !founders.some(f => f.name.toLowerCase() === h.name.toLowerCase()))
    .sort((a, b) => (b.linkedin_url ? 1 : 0) - (a.linkedin_url ? 1 : 0)).slice(0, 3);
  const workEmails = web.emails.filter(e => domain && e.endsWith('@' + domain) && !/^(info|hello|contact|support|sales|press|careers|jobs|privacy|legal|noreply|no-reply|security|abuse|webmaster|admin)@/.test(e));
  for (const f of [...founders, ...hiring_managers]) {
    f.linkedin_url ??= web.founderLinks[f.name.toLowerCase()] || null;
    if (!f.email && domain) {
      const [first, ...rest] = f.name.toLowerCase().replace(/[^a-z ]/g, '').split(' '); const last = rest.at(-1) || '';
      const pub = workEmails.find(e => e.startsWith(`${first}.${last}@`) || e.startsWith(`${first}${last}@`) || e.startsWith(`${first[0]}${last}@`) || e === `${first}@${domain}`);
      if (pub) { f.email = pub; f.email_label = 'published'; f.source = 'company website'; }
      else {
        const fp = await findpeopleEmail(f.name, domain);
        if (fp) Object.assign(f, fp);
        else if (workEmails.some(e => /^[a-z]+\.[a-z]+@/.test(e))) { f.email = `${first}.${last}@${domain}`; f.email_label = 'likely'; f.source = 'email pattern on company domain'; }
      }
    }
    f.email ??= null; f.email_label ??= null;
  }
  seed.companies[slug] = {
    company: co.company, website_url: site ? new URL(site).origin + '/' : null,
    linkedin_url: web.linkedin_url || wd?.linkedin_url || prev.linkedin_url || null,
    careers_url: [web.careers_url, prev.careers_url].find(u=>u&&!badUrl(u)) || null,
    office_address: web.office_address?.address || prev.office_address || null,
    city: web.office_address?.city || wd?.city || prev.city || null,
    country: web.office_address?.country || wd?.country || prev.country || null,
    founders, hiring_managers, source: 'wikidata+company website' + (monidCalls ? '+findpeople.so' : ''),
    enriched_at: new Date().toISOString(),
  };
  return seed.companies[slug];
}

const todo = (only.length?companies.filter(c=>only.includes(c.slug)):companies.slice(offset, offset + limit));
let done = 0;
const queue = [...todo];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) { const co = queue.shift(); const r = await enrich(co); done++; console.log(`${done}/${todo.length}`, co.company, 'founders', r.founders.length, 'hiring', (r.hiring_managers||[]).length, 'city', r.city || '-'); }
}));
seed.generatedAt = new Date().toISOString();
writeFileSync(seedPath, JSON.stringify(seed, null, 1));
const all = Object.values(seed.companies);
console.log(JSON.stringify({
  liveCompanies: companies.length, seedCompanies: all.length,
  withFounders: all.filter(c => c.founders.length).length,
  founders: all.reduce((n, c) => n + c.founders.length, 0),
  founderLinkedin: all.flatMap(c => c.founders).filter(f => f.linkedin_url).length,
  withHiringManagers: all.filter(c => (c.hiring_managers||[]).length).length,
  hiringManagers: all.reduce((n, c) => n + (c.hiring_managers||[]).length, 0),
  hiringManagerLinkedin: all.flatMap(c => c.hiring_managers||[]).filter(f => f.linkedin_url).length,
  hiringEmails: Object.fromEntries(['verified', 'published', 'likely'].map(l => [l, all.flatMap(c => c.hiring_managers||[]).filter(f => f.email_label === l).length])),
  emails: Object.fromEntries(['verified', 'published', 'likely'].map(l => [l, all.flatMap(c => c.founders).filter(f => f.email_label === l).length])),
  website: all.filter(c => c.website_url).length,
  companyLinkedin: all.filter(c => c.linkedin_url).length,
  careers: all.filter(c => c.careers_url).length,
  city: all.filter(c => c.city).length, address: all.filter(c => c.office_address).length,
  findpeopleCalls: monidCalls,
}, null, 1));
