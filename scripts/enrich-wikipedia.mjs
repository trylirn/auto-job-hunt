#!/usr/bin/env node
// Second pass: founders from Wikipedia infoboxes, only where the infobox
// official website domain matches the company's known domain. Merges into
// company-enrichment.json without overwriting existing contact data.
import { readFileSync, writeFileSync } from 'node:fs';
const UA = { 'User-Agent': 'EplicantBot/1.0 (+https://eplicant.com/companies)' };
const get = async u => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(10000) }); return r.ok ? await r.text() : null; } catch { return null; } };
const jget = async u => { const t = await get(u); try { return t ? JSON.parse(t) : null; } catch { return null; } };
const host = u => { try { return new URL(u.startsWith('http') ? u : 'https://' + u).hostname.replace(/^www\./, ''); } catch { return null; } };
const seedPath = new URL('../functions/_shared/company-enrichment.json', import.meta.url);
const seed = JSON.parse(readFileSync(seedPath));
const todo = Object.entries(seed.companies).filter(([, c]) => !c.founders?.length && c.website_url);
console.log('no-founder companies:', todo.length);
let done = 0, added = 0;
const queue = [...todo];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (queue.length) {
    const [slug, co] = queue.shift();
    const domain = host(co.website_url);
    try {
      const s = await jget(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(co.company + ' company')}&format=json&srlimit=5`);
      for (const hit of s?.query?.search || []) {
        const wt = await get(`https://en.wikipedia.org/w/index.php?title=${encodeURIComponent(hit.title)}&action=raw`);
        if (!wt) continue;
        const field = n => wt.match(new RegExp(`\\|\\s*${n}\\s*=\\s*([^\\n]+)`, 'i'))?.[1]?.trim();
        const site = field('website') || field('homepage') || '';
        let siteHost = host((site.match(/\{\{URL\|([^}|]+)/i)?.[1] || site.replace(/[\[\]{}]/g, '').split(/\s/)[0] || ''));
        if (!siteHost && /official url/i.test(site)) {
          const pp = await jget(`https://en.wikipedia.org/w/api.php?action=query&prop=pageprops&titles=${encodeURIComponent(hit.title)}&format=json`);
          const qid = Object.values(pp?.query?.pages || {})[0]?.pageprops?.wikibase_item;
          if (qid) { const ent = (await jget(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`))?.entities?.[qid];
            const sites = (ent?.claims?.P856 || []).map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
            siteHost = sites.map(host).find(h => h === domain) || null; }
        }
        if (!domain || !siteHost || !(siteHost === domain || siteHost.endsWith('.' + domain) || domain.endsWith('.' + siteHost))) continue;
        const raw = field('founder') || field('founders') || '';
        const cleaned = raw.replace(/\{\{(?:ubl|plainlist|hlist)\|/gi, '').replace(/\}\}/g, '')
          .replace(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g, '$1').replace(/<br\s*\/?>/gi, '|');
        const names = cleaned.split(/[|,]/).flatMap(x => x.split(/\s+and\s+/i)).map(x => x.trim())
          .filter(n => /^[A-ZÀ-Ž][a-zA-ZÀ-ž.'-]+( [A-ZÀ-Ž][a-zA-ZÀ-ž.'-]+){1,3}$/.test(n));
        if (names.length) {
          co.founders = names.slice(0, 6).map(name => ({ name, title: 'Founder', linkedin_url: null, email: null, email_label: null, source: 'wikipedia infobox (domain-verified)' }));
          co.source = (co.source || '') + '+wikipedia';
          added++;
          console.log(co.company, 'founders', names.join(', '));
        }
        break;
      }
    } catch {}
    done++;
    if (done % 25 === 0) console.log(done, '/', todo.length, 'added', added);
  }
}));
seed.generatedAt = new Date().toISOString();
writeFileSync(seedPath, JSON.stringify(seed, null, 1));
const all = Object.values(seed.companies);
console.log(JSON.stringify({ companies: all.length, withFounders: all.filter(c => c.founders.length).length, founders: all.reduce((n, c) => n + c.founders.length, 0), wikipediaAdded: added }));
