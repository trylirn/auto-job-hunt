#!/usr/bin/env node
// LinkedIn-first HR discovery (Isaac, 2026-12-23): LinkedIn is the
// FIRST search area for HR/hiring-manager contacts, before company
// websites, Wikidata, Monid or Treg. Public search only: queries are
// run in a public search engine (site:linkedin.com/in ...) by the
// daily enrichment agent; this script never fetches linkedin.com,
// never logs in, and never scrapes/evades LinkedIn. It only
// (a) prints the queries to run, and (b) validates + merges findings
// copied from public search-result titles/snippets into the seed.
// A finding is accepted only when the public snippet/title itself
// evidences: a person name, an HR/people/talent/recruiting title,
// the company, and a linkedin.com/in/ profile URL.
import { readFileSync, writeFileSync } from 'node:fs';
import { isHiringTitle } from './hiring-managers.mjs';

export const HR_TITLE_EXTRA = /\b(human resources|hr (?:manager|director|lead|head|business partner)|people (?:ops|operations|partner|manager|director|lead)|talent acquisition|recruiter|recruiting|chief people officer|head of people)\b/i;
export const isHrTitle = (t) => isHiringTitle(t) || HR_TITLE_EXTRA.test(t || '');

/** Public-search queries, LinkedIn first, one company at a time. */
export function linkedinHrQueries(company, domain = null) {
  const c = `"${String(company).trim()}"`;
  const titles = '"Head of People" OR "Chief People Officer" OR "VP People" OR "People Operations" OR "Talent Acquisition" OR "Head of Talent" OR "HR Director" OR "Human Resources" OR recruiter';
  const q = [`site:linkedin.com/in ${c} (${titles})`];
  if (domain) q.push(`site:linkedin.com/in ${c} ${domain} (people OR talent OR recruiting OR "human resources")`);
  return q;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Validate one public-search finding; returns contact or null+reason. */
export function validateLinkedinHrFinding(f, company) {
  const name = String(f?.name || '').trim().replace(/\s+/g, ' ');
  const title = String(f?.title || '').trim().replace(/\s+/g, ' ');
  const url = String(f?.linkedin_url || '').trim();
  const evidence = `${f?.evidence || ''} ${title}`;
  if (!/^[A-Z][a-zà-ÿ'’-]+(?: [A-Z][a-zà-ÿ'’-]+){1,3}$/.test(name)) return { ok: false, reason: 'bad_name' };
  if (!/^https:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]+\/?$/.test(url)) return { ok: false, reason: 'bad_linkedin_url' };
  if (!isHrTitle(title) && !isHrTitle(evidence)) return { ok: false, reason: 'no_hr_title_in_evidence' };
  if (!norm(evidence).includes(norm(company))) return { ok: false, reason: 'company_not_in_evidence' };
  return { ok: true, contact: { name, title: title || 'Human Resources',
    linkedin_url: url.replace(/\/$/, ''), email: null, email_label: null,
    source: 'LinkedIn public search' } };
}

/** Merge validated LinkedIn-first HR contacts into a seed company. */
export function mergeLinkedinHr(seedCompany, contacts) {
  const by = new Map((seedCompany.hiring_managers || []).map(h => [h.name.toLowerCase(), { ...h }]));
  let added = 0;
  for (const c of contacts) {
    const k = c.name.toLowerCase();
    if (!by.has(k)) added++;
    // LinkedIn-first record wins for title/URL/source; never drop an email.
    by.set(k, { ...by.get(k), ...c, email: by.get(k)?.email || null,
      email_label: by.get(k)?.email_label || null });
  }
  seedCompany.hiring_managers = [...by.values()].slice(0, 3);
  return added;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args[0] === '--queries') {
    for (const name of (args[1] || '').split(',').map(s => s.trim()).filter(Boolean))
      for (const q of linkedinHrQueries(name)) console.log(q);
  } else if (args[0] === '--apply' && args[1]) {
    // findings.json: [{slug, company, name, title, linkedin_url, evidence}]
    const findings = JSON.parse(readFileSync(args[1], 'utf8'));
    const seedPath = new URL('../functions/_shared/company-enrichment.json', import.meta.url);
    const seed = JSON.parse(readFileSync(seedPath, 'utf8'));
    seed.companies ??= {};
    let added = 0, rejected = [];
    for (const f of findings) {
      const v = validateLinkedinHrFinding(f, f.company);
      if (!v.ok) { rejected.push({ company: f.company, name: f.name, reason: v.reason }); continue; }
      const slug = f.slug || norm(f.company).replace(/ /g, '-');
      seed.companies[slug] ??= { company: f.company, founders: [], hiring_managers: [] };
      added += mergeLinkedinHr(seed.companies[slug], [v.contact]);
    }
    seed.generatedAt = new Date().toISOString();
    writeFileSync(seedPath, JSON.stringify(seed, null, 1));
    console.log(JSON.stringify({ added, rejected }, null, 1));
  } else {
    console.log('Usage: --queries "Company A,Company B" | --apply findings.json');
  }
}
