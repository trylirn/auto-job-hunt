#!/usr/bin/env node
// Likely-email tier (Isaac approved 2026-12-24, modelled on RemJobs).
// Tiers: published = on company/authoritative page; verified = SMTP mail
// server accepted AND domain is not catch-all; likely = pattern-generated,
// NOT confirmed, always labelled "Likely — not confirmed" in the UI.
// Pattern is learned from published employee addresses on the company's own
// website (or an existing contact email at the same company). Stricter for
// large companies: no known pattern => no likely email. Small companies /
// founders may use the firstname@ pattern. SMTP checking is opt-in
// (--smtp N, low volume, RCPT only, no mail sent, catch-all probe first);
// without it, generated addresses stay 'likely' and verification is a
// documented next pass. No broker data, no LinkedIn scraping/login.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolveMx } from 'node:dns/promises';
import net from 'node:net';

export const GENERIC_LOCALS = new Set(['info','hello','contact','support','sales','press','careers','jobs','privacy','legal','noreply','no-reply','security','abuse','webmaster','admin','team','hr','people','talent','recruiting','hiring','founders','ceo','office','enquiries','inquiries','help','billing','marketing','partners','investors','media','news','blog','events','community','success','service','services','solutions','product','engineering','design','data','ops','operations','finance','accounts','orders','shop','store','customers','clients','members','users','welcome','join','apply','applications','recruitment','work','growth','brand','content','editorial','research','labs','studio','hq','general','mail','email','post','inbox','reach','talk','chat','call','phone','fax','address','location','map','directions','feedback','survey','review','reviews','testimonial','testimonials','case','studies','resources','downloads','demo','trial','free','pricing','plans','features','integrations','api','developers','docs','documentation','status','uptime','security','trust','compliance','terms','policy','cookies','gdpr','accessibility','sitemap','rss','feed','subscribe','newsletter','unsubscribe','optout','remove','delete','update','settings','account','login','signup','register','password','reset','verify','confirm','activate','invite','refer','share','social','twitter','linkedin','facebook','instagram','youtube','github','x','mastodon','bluesky','threads','tiktok','pinterest','snapchat','whatsapp','telegram','discord','slack','zoom','meet','calendar','schedule','book','booking','reserve','ticket','tickets','event','webinar','workshop','conference','summit','meetup','hackathon','bootcamp','course','training','education','learning','academy','school','university','college','institute','foundation','charity','donate','volunteer','sponsor','sponsorship','advertise','advertising','affiliate','reseller','distributor','vendor','supplier','procurement','purchasing','salesforce','hubspot','zendesk','intercom','drift','crisp','tawk','livechat','chatbot','bot','ai','ml','analytics','tracking','pixel','tag','gtm','ga','seo','sem','ppc','ads','campaign','promo','promotion','discount','offer','deal','coupon','voucher','gift','reward','loyalty','points','credits','wallet','payment','payments','checkout','cart','invoice','receipt','refund','returns','shipping','delivery','tracking','order','orders','tracking']);
export const normalizeName = (name='') => name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z\s'-]/g,' ').split(/\s+/).map(p=>p.replace(/['-]/g,'')).filter(Boolean);
export function nameParts(name){ const p=normalizeName(name); if(p.length<2) return null; return {first:p[0], last:p[p.length-1]}; }
export function candidateFor(name, pattern, domain){
  const n=nameParts(name); if(!n||!domain) return null; const {first,last}=n;
  const local={ 'first':first, 'first.last':`${first}.${last}`, 'flast':`${first[0]}${last}`,
    'firstlast':`${first}${last}`, 'f.last':`${first[0]}.${last}`, 'last.first':`${last}.${first}`,
    'first_last':`${first}_${last}`, 'last':last }[pattern];
  return local?`${local}@${domain}`:null;
}
export function classifyLocal(local){
  if(!local||GENERIC_LOCALS.has(local)) return null;
  if(/^[a-z]+\.[a-z]+$/.test(local)) return local.split('.')[0].length===1?'f.last':'first.last';
  if(/^[a-z]+_[a-z]+$/.test(local)) return 'first_last';
  if(/^[a-z]{3,}$/.test(local)) return 'first';
  return null;
}
/** Infer pattern from published employee emails. Dot patterns are strong
 *  evidence (1 enough); single-token needs >=2 to call it known. */
export function inferPattern(emails, domain){
  const counts={};
  for(const e of emails||[]){ const [local,host]=String(e).toLowerCase().split('@');
    if(host!==domain) continue; const p=classifyLocal(local); if(p) counts[p]=(counts[p]||0)+1; }
  const dot=Object.entries(counts).filter(([p])=>p.includes('.')||p.includes('_')).sort((a,b)=>b[1]-a[1])[0];
  if(dot) return {pattern:dot[0], evidence:dot[1], known:true, counts};
  if((counts.first||0)>=2) return {pattern:'first', evidence:counts.first, known:true, counts};
  return {pattern:null, evidence:0, known:false, counts};
}
/** Decide a likely email. jobs = live job count (size proxy). */
export function decideLikely({name, kind, domain, jobs=0, patternInfo}){
  if(!nameParts(name)||!domain) return null;
  if(patternInfo?.known) return {email:candidateFor(name,patternInfo.pattern,domain), pattern:patternInfo.pattern,
    source:`likely: ${patternInfo.pattern} pattern from published addresses on company website`};
  if(kind==='founder' || (jobs>0 && jobs<10)) return {email:candidateFor(name,'first',domain), pattern:'first',
    source:'likely: firstname pattern (small company/founder, not confirmed)'};
  if(kind==='hr' && jobs>=10 && jobs<50) return {email:candidateFor(name,'first.last',domain), pattern:'first.last',
    source:'likely: firstname.lastname pattern for mid-size company (not confirmed)'};
  return null; // large-company HR (>=50 live jobs) or unknown size: known pattern required
}
export const registrable = (host='') => { const p=host.replace(/^www\./,'').split('.'); return p.length>2?p.slice(-2).join('.'):host.replace(/^www\./,''); };
// ATS/career-site pseudo-domains are never a work-email domain: a likely
// address @myworkdayjobs.com or @oraclecloud.com would be plainly wrong.
export const isAtsDomain = (d='') => /(myworkdayjobs|oraclecloud|greenhouse\.io|lever\.co|ashbyhq|smartrecruiters|workable|externalcareersite|fa\.ocs)/i.test(d);
export function domainOf(company, seedCo){
  const fromLogo=(company?.company_logo||'').match(/[?&]domain=([^&]+)/)?.[1];
  if(fromLogo){ const d=registrable(decodeURIComponent(fromLogo).split('~')[0]); if(!isAtsDomain(d)) return d; }
  for(const u of [seedCo?.website_url, company?.website_url]){ try{ const d=registrable(new URL(u).hostname); if(!isAtsDomain(d)) return d; }catch{} }
  return null;
}
// --- SMTP verification (opt-in, low volume, no mail sent) ---
export async function smtpCheck(email, {timeoutMs=8000}={}){
  const domain=email.split('@')[1];
  let mx; try{ mx=(await resolveMx(domain)).sort((a,b)=>a.priority-b.priority)[0]?.exchange; }catch{ return {status:'no-mx'}; }
  if(!mx) return {status:'no-mx'};
  const probe=(addr)=>new Promise((resolve)=>{
    const sock=net.connect(25,mx); let buf='',step=0,done=false;
    const finish=(v)=>{ if(!done){done=true; try{sock.destroy();}catch{} resolve(v);} };
    sock.setTimeout(timeoutMs,()=>finish({code:0,error:'timeout'}));
    sock.on('error',e=>finish({code:0,error:e.code||e.message}));
    sock.on('data',d=>{ buf+=d.toString(); const lines=buf.split('\r\n'); buf=lines.pop();
      for(const line of lines){ const code=parseInt(line.slice(0,3),10); if(line[3]==='-') continue;
        if(step===0){ if(code!==220) return finish({code}); sock.write('HELO eplicant.com\r\n'); step=1; }
        else if(step===1){ sock.write('MAIL FROM:<verify@eplicant.com>\r\n'); step=2; }
        else if(step===2){ if(code>=400) return finish({code}); sock.write(`RCPT TO:<${addr}>\r\n`); step=3; }
        else if(step===3){ sock.write('QUIT\r\n'); return finish({code}); } } });
  });
  const random=`no-such-user-${Math.random().toString(36).slice(2,10)}@${domain}`;
  const catchAll=await probe(random);
  if(catchAll.code>=200&&catchAll.code<300) return {status:'catch-all', mx}; // never 'verified'
  const r=await probe(email);
  if(r.code>=200&&r.code<300) return {status:'verified', mx};
  if(r.code>=500) return {status:'rejected', code:r.code, mx};
  return {status:'unknown', code:r.code, error:r.error, mx};
}
// --- CLI backfill ---
const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if(isMain){
  const arg=(n,d)=>{const i=process.argv.indexOf(n);return i>-1?+process.argv[i+1]:d;};
  const limit=arg('--limit',Infinity), smtpLimit=arg('--smtp',0), dry=process.argv.includes('--dry-run');
  const UA={'User-Agent':'EplicantBot/1.0 (+https://eplicant.com/companies)'};
  const get=async(u,t=6000)=>{try{const r=await fetch(u,{headers:UA,redirect:'follow',signal:AbortSignal.timeout(t)});return r.ok?{url:r.url,text:(await r.text()).slice(0,900000)}:null;}catch{return null;}};
  const companies=[]; const seen=new Set();
  for(let o=0;;o+=1000){ let page=[];
    // API intermittently serves the Dec-16 snapshot fallback (no slugs,
    // jobs=0 for seed companies -> no likely emails). Retry snapshot pages.
    for(let attempt=0;attempt<4;attempt++){ const r=await get(`https://eplicant.com/api/companies?limit=1000&offset=${o}`,90000);
      const j=r?JSON.parse(r.text):{}; page=j.companies??[];
      if(!j.snapshot && page.every(c=>c.slug)) break;
      console.log(`offset ${o}: snapshot fallback, retry ${attempt+1}`); page=[];
      await new Promise(res=>setTimeout(res,5000)); }
    const fresh=page.filter(c=>!seen.has(c.slug)&&seen.add(c.slug));
    companies.push(...fresh); if(page.length<1000||!fresh.length) break; }
  const bySlug=new Map(companies.map(c=>[c.slug,c]));
  const seedPath=new URL('../functions/_shared/company-enrichment.json',import.meta.url);
  const seed=JSON.parse(readFileSync(seedPath));
  // Targets: seed companies with contacts lacking email, most live jobs first;
  // today's neither-email-nor-LinkedIn contacts naturally included.
  const targets=Object.entries(seed.companies).map(([slug,co])=>({slug,co,jobs:bySlug.get(slug)?.jobs??0,
    missing:[...(co.hiring_managers||[]).map(p=>({p,kind:'hr'})),...(co.founders||[]).map(p=>({p,kind:'founder'}))].filter(x=>!x.p.email)}))
    .filter(t=>t.missing.length).sort((a,b)=>b.jobs-a.jobs).slice(0,limit);
  console.log(`targets ${targets.length} companies, ${targets.reduce((n,t)=>n+t.missing.length,0)} contacts lacking email`);
  let added={hr:0,founder:0}, smtpDone=0, smtpVerified=0, smtpCatchAll=0, changed=[], processed=0;
  const queue=[...targets];
  await Promise.all(Array.from({length:16},async()=>{
    while(queue.length){ const t=queue.shift(); const live=bySlug.get(t.slug);
      const domain=domainOf(live,t.co); if(!domain) continue;
      // Learn pattern: existing contact emails + published site addresses.
      const siteEmails=[...(t.co.hiring_managers||[]),...(t.co.founders||[])].map(p=>p.email).filter(Boolean);
      const base=live?.website_url||t.co.website_url||`https://${domain}`;
      await Promise.all(['/','/about','/team','/leadership','/contact','/careers'].map(async path=>{
        let url; try{url=new URL(path,base).href;}catch{return;}
        const page=await get(url); if(!page) return;
        for(const m of page.text.matchAll(/[\w.+-]+@[\w-]+\.[\w.]+/g)) siteEmails.push(m[0].toLowerCase().replace(/\.$/,''));
      }));
      const patternInfo=inferPattern([...new Set(siteEmails)],domain);
      for(const {p,kind} of t.missing){
        // Published exact match on site wins over likely.
        const n=nameParts(p.name);
        const pub=n&&[...new Set(siteEmails)].find(e=>e===candidateFor(p.name,'first.last',domain)||e===candidateFor(p.name,'first',domain)||e===candidateFor(p.name,'flast',domain));
        if(pub){ p.email=pub; p.email_label='published'; p.source='company website'; added[kind]++; changed.push(t.slug); continue; }
        const d=decideLikely({name:p.name,kind,domain,jobs:t.jobs,patternInfo});
        if(!d?.email) continue;
        p.email=d.email; p.email_label='likely'; p.source=p.source?`${p.source}; ${d.source}`:d.source; added[kind]++; changed.push(t.slug);
        if(smtpDone<smtpLimit){ smtpDone++; const r=await smtpCheck(d.email);
          if(r.status==='verified'){p.email_label='verified';p.source='likely pattern, mail server accepted (not catch-all)';smtpVerified++;}
          else if(r.status==='catch-all'){smtpCatchAll++; p.source+='; domain catch-all, not verified';}
          else if(r.status==='rejected'){p.email=null;p.email_label=null;p.source='likely candidate rejected by mail server, removed';added[kind]--;}
        }
      }
      processed++; if(processed%25===0){ console.log(`processed ${processed}/${targets.length} added hr=${added.hr} founder=${added.founder}`);
        if(!dry){ seed.generatedAt=new Date().toISOString(); writeFileSync(seedPath,JSON.stringify(seed,null,1)); } }
    }
  }));
  const stats=(key)=>{const p=Object.values(seed.companies).flatMap(c=>c[key]||[]);
    return {people:p.length,email:p.filter(x=>x.email).length,verified:p.filter(x=>x.email_label==='verified').length,
      published:p.filter(x=>x.email_label==='published').length,likely:p.filter(x=>x.email_label==='likely').length,
      linkedin:p.filter(x=>x.linkedin_url).length,both:p.filter(x=>x.email&&x.linkedin_url).length,
      neither:p.filter(x=>!x.email&&!x.linkedin_url).length};};
  console.log(JSON.stringify({added,smtp:{checked:smtpDone,verified:smtpVerified,catchAll:smtpCatchAll},
    changedCompanies:[...new Set(changed)].length,hr:stats('hiring_managers'),founders:stats('founders')},null,1));
  if(!dry){ seed.generatedAt=new Date().toISOString(); writeFileSync(seedPath,JSON.stringify(seed,null,1)); }
  writeFileSync('/tmp/likely-changed-slugs.json',JSON.stringify([...new Set(changed)]));
}
