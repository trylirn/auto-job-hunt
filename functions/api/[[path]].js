import { COUNTRY_HUBS, REMOTE_CATEGORIES } from '../_shared/seo-data.js';
import { uniqueJobSlug } from '../_shared/job-slug.js';
import { REGION_HUB_SLUGS } from '../_shared/seo.js';
import { snapshotFallback } from '../_shared/snapshot-fallback.js';
import { staticPost } from '../_shared/posts-fallback.js';
import enrichment from '../_shared/company-enrichment.json';
import { gateJob, gateFounders, gateContacts, contactSummary, PLANS, SPONSORED, paystackCharge, paystackEnabled, paystackGrant, verifyPaystackSignature, gumroadEnabled, gumroadCheckoutUrl, LISTINGS, gumroadListingEnabled, gumroadListingCheckoutUrl, gumroadListingEvent, isPaidFeaturedFree, parseGumroadPing, gumroadEvent, membershipSummary, gumroadCancel, gumroadManageUrl, isOwnerAccess, ownerAccessSummary } from '../_shared/membership.js';
import { googleEnabled, googleAuthUrl, verifyGoogleIdToken, exchangeGoogleCode } from '../_shared/google-auth.js';
import { clerkEnabled, clerkRequestUser } from '../_shared/clerk-auth.js';
import { validateInput, aiCheck, heuristicCheck, stripHtml } from '../_shared/resume-check.js';
import { cleanTargets, seedTargets, findpeopleEmails, MAX_DAILY_EMAIL_CALLS } from '../_shared/enrich-emails.js';
import { cleanTregCompanies, tregSeedCompanies, tregHrEnrich, withD1Retry, isD1Overload, TREG_MAX_COMPANIES_PER_RUN, TREG_FREE_DAILY_PER_ENDPOINT } from '../_shared/enrich-treg.js';
import { normalizeSubmissionContacts, storeSubmissionContacts } from '../_shared/submission-contacts.js';
import { hubLocationMatches, isWorldwideLocation, locationQuerySql, WORLDWIDE_SQL, US_SQL } from '../_shared/location-match.js';
import { normalizeEmail, plunkConfig, subscribeToPlunk } from '../_shared/plunk-newsletter.js';
import { FREE_RESUME_CHECKS, resumeAllowance, buildDailyDigest, sendViaPlunk } from '../_shared/free-hooks.js';
import { handlePitchRequest } from '../_shared/write-for-us-pitch.js';
import { companySlug, ensureCompanies, rememberCompany, websiteFaviconUrl } from '../_shared/companies.js';
import { safeEqual } from '../_shared/html.js';
import { validateEventSubmission, decodeEventImage, publicEvent, EVENT_TICKET_COSTS, normalizeTicketCost } from '../_shared/events.js';
import { companyEvidenceFromRows, isJunkCompanyName } from '../_shared/company-evidence.js';
import { createPrimarySqlResolver, maybeMaintainPrimaryFlags } from '../_shared/primary-flag.js';
import { SALARY_FLOORS, SENIORITIES, EMPLOYMENT_TYPES, ensureJobFilterSchema, jobFilterFields, maybeMaintainJobFilters, awaitJobFilterBackfill, normalizeEmployment } from '../_shared/job-filters.js';
const seedCompanies=()=>Object.values(enrichment.companies||{}).map(c=>({company:c.company}));
const J=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json',...h}});
const parse=v=>{try{return v?JSON.parse(v):null}catch{return null}};
const job=r=>r&&({...r,is_remote:!!r.is_remote,is_featured:!!r.is_featured,tags:parse(r.tags),skills:parse(r.skills),apply_variants:parse(r.apply_variants)});
const post=r=>r&&({...r,tags:parse(r.tags),citations:parse(r.citations)});
const COLS="id,title,company,location,job_type,category,description,clean_description,apply_url,url,source,external_id,posted_at,salary,tags,company_logo,is_remote,created_at,listing_type,slug,updated_at,apply_before,apply_before_date,archived_at,closed_at,last_seen_at,skills,employment_type,is_featured,featured_until,apply_variants,payment_status";
const primaryResolver=createPrimarySqlResolver();
let PRIMARY_SQL=primaryResolver.sql;
let primaryMaintenanceStarted=false;
async function ensurePrimarySql(env){try{PRIMARY_SQL=await primaryResolver.ensure(env.DB)}catch{}
 if(!primaryMaintenanceStarted&&env.DB&&!primaryResolver.usingFlag){primaryMaintenanceStarted=true;
  maybeMaintainPrimaryFlags(env.DB).then(async()=>{PRIMARY_SQL=await primaryResolver.ensure(env.DB)}).catch(()=>{primaryMaintenanceStarted=false})}
 return PRIMARY_SQL}
const esc=s=>String(s).replace(/[%_\\]/g,'\\$&');
async function hash(pw,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},k,256);return btoa(String.fromCharCode(...new Uint8Array(b)))}
const b64=a=>btoa(String.fromCharCode(...a)); const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
// Materialised aggregations (companies directory/live, stats,
// categories, hub/combo counts): in-isolate memo + persistent agg_cache
// row (migration 0024 created the table; it was never used, so every
// cold isolate re-ran the full GROUP BY / directory merge, D1
// overloaded, and endpoints fell back to the 2,000-job snapshot —
// companies capped sample, stats placeholder 2,000, "cached sample"
// slowness, 2027-01-02 live test). Now: fresh agg row = 1 PK read;
// stale agg row = serve stale immediately, refresh in background via
// waitUntil; only a missing agg row computes inline. Payloads that
// fail validation (e.g. a placeholder-sized stats count) are returned
// to the caller but never stored, so they cannot poison the cache.
const materialisedCache=new Map();
let aggTableReady=null;
function ensureAggTable(env){
 if(!aggTableReady)aggTableReady=env.DB.prepare("CREATE TABLE IF NOT EXISTS agg_cache(key TEXT PRIMARY KEY,payload TEXT,updated_at TEXT)").run()
  .catch(e=>{aggTableReady=null;throw e});
 return aggTableReady}
async function aggRead(env,key){
 const read=()=>env.DB.prepare("SELECT payload,updated_at FROM agg_cache WHERE key=?").bind(key).first();
 let row=null;
 try{row=await read()}catch{await ensureAggTable(env).catch(()=>{});row=await read().catch(()=>null)}
 if(!row?.payload)return null;
 try{const at=Date.parse(/T/.test(row.updated_at||'')?row.updated_at:String(row.updated_at||'').replace(' ','T')+'Z');
  return{payload:JSON.parse(row.payload),at:Number.isFinite(at)?at:0}}catch{return null}}
async function aggWrite(env,key,value){
 await ensureAggTable(env);
 await env.DB.prepare("INSERT INTO agg_cache(key,payload,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET payload=excluded.payload,updated_at=excluded.updated_at")
  .bind(key,JSON.stringify(value),new Date().toISOString()).run()}
async function materialised(env,key,ttlSec,fn,{waitUntil,validate}={}){
 const hit=materialisedCache.get(key);
 if(hit&&Date.now()-hit.at<ttlSec*1000)return hit.promise;
 if(hit&&!hit.settled)return hit.promise; // compute already in flight
 const refresh=(staleEntry)=>{
  const entry={at:Date.now(),settled:false,value:null,promise:null};
  entry.promise=Promise.resolve().then(fn).then(async value=>{
   entry.settled=true;entry.value=value;
   if(validate&&!validate(value)){if(materialisedCache.get(key)===entry)materialisedCache.delete(key);return value}
   await aggWrite(env,key,value).catch(()=>{});
   return value});
  entry.promise.catch(()=>{ // refresh failed: keep serving stale, retry in ~60s
   if(materialisedCache.get(key)===entry){
    if(staleEntry){staleEntry.at=Date.now()-Math.max(0,ttlSec-60)*1000;materialisedCache.set(key,staleEntry)}
    else materialisedCache.delete(key)}});
  materialisedCache.set(key,entry);
  return entry.promise};
 if(hit?.settled){const p=refresh(hit);if(waitUntil)waitUntil(p.catch(()=>{}));return hit.value}
 const agg=await aggRead(env,key).catch(()=>null);
 if(agg){
  const entry={at:agg.at,settled:true,value:agg.payload,promise:Promise.resolve(agg.payload)};
  materialisedCache.set(key,entry);
  if(Date.now()-agg.at>=ttlSec*1000){const p=refresh(entry);if(waitUntil)waitUntil(p.catch(()=>{}))}
  return agg.payload}
 return refresh(null)}
// Shared companies aggregations: live hiring counts + permanent
// directory merged with them (junk-filtered, hiring first).
const LIVE_WHERE="archived_at IS NULL AND (source IS NULL OR source NOT IN ('himalayas','seed')) AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (listing_type IS NULL OR listing_type<>'opportunity')";
function companiesLive(env,waitUntil){
 return materialised(env,'companies-live-v2',3600,async()=>(await env.DB.prepare(`SELECT company,MAX(company_logo) company_logo,COUNT(*) jobs,SUM(CASE WHEN ${WORLDWIDE_SQL} THEN 1 ELSE 0 END) worldwide,MAX(posted_at) latest_posted_at,GROUP_CONCAT(DISTINCT category) categories FROM jobs WHERE ${LIVE_WHERE} AND ${PRIMARY_SQL} GROUP BY company`).all()).results||[],
  {waitUntil,validate:v=>Array.isArray(v)&&v.length>0})}
function companiesDirectory(env,waitUntil){
 return materialised(env,'companies-directory-v2',3600,async()=>{
  await ensureCompanies(env.DB,seedCompanies()).catch(()=>{});
  const{results:dir}=await env.DB.prepare("SELECT slug,name company,company_logo,last_seen_at FROM companies").all();
  const live=await companiesLive(env,waitUntil);
  const liveBySlug=new Map();
  for(const r of live){const k=companySlug(r.company),e=liveBySlug.get(k);
   if(!e)liveBySlug.set(k,{...r});
   else{e.jobs+=r.jobs;e.worldwide+=r.worldwide;e.company_logo=e.company_logo||r.company_logo;
    e.latest_posted_at=[e.latest_posted_at,r.latest_posted_at].filter(Boolean).sort().at(-1)||null;
    e.categories=[...new Set([e.categories,r.categories].filter(Boolean).join(',').split(','))].join(',')}}
  const dirSlugs=new Set(dir.map(c=>c.slug));
  return [...dir.map(c=>{const l=liveBySlug.get(c.slug);
     return{company:c.company,slug:c.slug,company_logo:l?.company_logo||c.company_logo||null,
      jobs:l?.jobs||0,worldwide:l?.worldwide||0,latest_posted_at:l?.latest_posted_at||null,
      categories:l?.categories||null,last_seen_at:c.last_seen_at}}),
    ...[...liveBySlug.entries()].filter(([k])=>!dirSlugs.has(k)).map(([slug,l])=>({...l,slug,last_seen_at:null}))]
   .filter(c=>!isJunkCompanyName(c.company))
   .sort((x,y)=>y.jobs-x.jobs||x.company.localeCompare(y.company))},
  {waitUntil,validate:v=>Array.isArray(v)&&v.length>100})}
// D1 fixed-window rate limit (hashed bucket keys, no raw IP/email
// stored). Fails open on D1 errors so an overload cannot lock out
// legitimate users; Cloudflare WAF rules remain the outer layer.
let rateLimitTableReady=null;
async function rateLimitOk(env,bucket,limit,windowSec){
 try{
  if(!rateLimitTableReady)rateLimitTableReady=env.DB.prepare("CREATE TABLE IF NOT EXISTS security_rate_limits(bucket TEXT PRIMARY KEY,count INTEGER NOT NULL DEFAULT 0,window_start INTEGER NOT NULL)").run().catch(e=>{rateLimitTableReady=null;throw e});
  await rateLimitTableReady;
  const now=Math.floor(Date.now()/1000),ws=now-(now%windowSec),key=await sha(bucket+':'+ws);
  const row=await env.DB.prepare("INSERT INTO security_rate_limits(bucket,count,window_start) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count").bind(key,ws).first();
  if(Math.random()<0.01)env.DB.prepare("DELETE FROM security_rate_limits WHERE window_start<?").bind(now-7*86400).run().catch(()=>{});
  return (row?.count||1)<=limit;
 }catch{return true}}
const clientIp=req=>req.headers.get('cf-connecting-ip')||'unknown';
async function user(req,env){
 // Clerk first (once keys are set): verify the session JWT, resolve
 // the user by email so Gumroad memberships match, link/create the
 // local row. Bad/expired Clerk token = signed out, no fallback.
 let cu=null;
 try{cu=await clerkRequestUser(req,env)}catch{return null}
 if(cu){
  // Verified Clerk identity stands even if D1 is momentarily overloaded
  // (2026-12-29: owner admin enrichment got "Sign in required" while
  // signed in, because the local-row lookup threw into signed-out).
  try{let u=await env.DB.prepare("SELECT id,email,display_name,role FROM users WHERE email=?").bind(cu.email).first();
   if(!u){const id=crypto.randomUUID(),salt=crypto.getRandomValues(new Uint8Array(16));
    await env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)")
     .bind(id,cu.email,b64(salt)+':'+await hash(crypto.randomUUID(),salt),cu.display_name).run();
    u={id,email:cu.email,display_name:cu.display_name,role:null}}
   try{await env.DB.prepare("UPDATE users SET clerk_user_id=?,display_name=COALESCE(display_name,?) WHERE id=?")
     .bind(cu.clerk_id,cu.display_name,u.id).run()}catch{/* migration 0010 pending */}
   return {...u,display_name:u.display_name||cu.display_name,avatar_url:cu.avatar_url,clerk_id:cu.clerk_id}
  }catch{return {id:cu.clerk_id,email:cu.email,display_name:cu.display_name,role:null,avatar_url:cu.avatar_url,clerk_id:cu.clerk_id}}}
 const c=(req.headers.get('Cookie')||'').match(/eplicant_session=([^;]+)/);if(!c)return null;const th=await sha(c[1]);return withD1Retry(()=>env.DB.prepare("SELECT u.id,u.email,u.display_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP").bind(th).first(),{attempts:5,baseMs:800})}

// Self-heal membership schema: D1 migrations are not applied by Pages
// deploys, and migration 0006's plan CHECK lacks 'pass'. Without this
// a paid ping 500s (or pass grant fails) and buyers stay locked.
let schemaReady=null;
function ensureMembershipSchema(env){
 if(!schemaReady)schemaReady=(async()=>{
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS memberships(
   email TEXT PRIMARY KEY,user_id TEXT,plan TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active',
   current_period_end TEXT NOT NULL,gumroad_sale_id TEXT,gumroad_subscription_id TEXT,
   gumroad_product_id TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
   updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS gumroad_events(
   event_key TEXT PRIMARY KEY,resource_name TEXT,sale_id TEXT,subscription_id TEXT,email TEXT,
   processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  for(const c of['gumroad_sale_id','gumroad_subscription_id','gumroad_product_id'])
   try{await env.DB.prepare(`ALTER TABLE memberships ADD COLUMN ${c} TEXT`).run()}catch{}
  const row=await env.DB.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='memberships'").first();
  if(row?.sql&&/CHECK\s*\(\s*plan/i.test(row.sql)&&!/pass/.test(row.sql)){
   await env.DB.batch([
    env.DB.prepare("ALTER TABLE memberships RENAME TO memberships_old"),
    env.DB.prepare(`CREATE TABLE memberships(email TEXT PRIMARY KEY,user_id TEXT,plan TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'active',current_period_end TEXT NOT NULL,gumroad_sale_id TEXT,
     gumroad_subscription_id TEXT,gumroad_product_id TEXT,
     created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
    env.DB.prepare(`INSERT OR IGNORE INTO memberships(email,user_id,plan,status,current_period_end,
     gumroad_sale_id,gumroad_subscription_id,gumroad_product_id,created_at,updated_at)
     SELECT email,user_id,plan,status,current_period_end,gumroad_sale_id,gumroad_subscription_id,
     gumroad_product_id,created_at,updated_at FROM memberships_old`),
    env.DB.prepare("DROP TABLE memberships_old")]);
  }
 })().catch(e=>{schemaReady=null;throw e});
 return schemaReady}

// One-time DDL gated by a schema_state marker: cold isolates used to
// re-run CREATE TABLE + a dozen ALTERs on the jobs/companies preamble
// before every first response. Marker hit = one PK read.
const ensureOnceCache=new Map();
function ensureOnce(env,key,fn){
 if(!ensureOnceCache.has(key))ensureOnceCache.set(key,(async()=>{
  const marker=await env.DB.prepare("SELECT value FROM schema_state WHERE key=?").bind(key).first().catch(()=>null);
  if(marker)return;
  await fn();
  try{await env.DB.prepare("CREATE TABLE IF NOT EXISTS schema_state(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT)").run();
   await env.DB.prepare("INSERT OR IGNORE INTO schema_state(key,value,updated_at) VALUES(?,'done',CURRENT_TIMESTAMP)").bind(key).run()}catch{}
 })().catch(e=>{ensureOnceCache.delete(key);throw e}));
 return ensureOnceCache.get(key)}
function ensureListingSchema(env){
 return ensureOnce(env,'listing_schema_v1',async()=>{
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS sponsored_listings(
   id TEXT PRIMARY KEY,kind TEXT NOT NULL CHECK(kind IN ('hiring','product')),name TEXT NOT NULL,
   website_url TEXT NOT NULL,target_url TEXT,tagline TEXT,email TEXT NOT NULL,
   status TEXT NOT NULL DEFAULT 'pending',paystack_reference TEXT,amount INTEGER,currency TEXT,
   paid_at TEXT,expires_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
   updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  for(const c of ['gumroad_sale_id','gumroad_product_id'])
   try{await env.DB.prepare(`ALTER TABLE sponsored_listings ADD COLUMN ${c} TEXT`).run()}catch{}
  for(const [c,t] of [['is_featured','INTEGER DEFAULT 0'],['featured_until','TEXT'],['payment_status','TEXT'],['gumroad_sale_id','TEXT'],['closed_at','TEXT'],['last_seen_at','TEXT']])
   try{await env.DB.prepare(`ALTER TABLE jobs ADD COLUMN ${c} ${t}`).run()}catch{}
 })}
let eventSchemaReady=null;
function ensureEventSchema(env){
 if(!eventSchemaReady)eventSchemaReady=(async()=>{
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS event_submissions(
   id TEXT PRIMARY KEY,title TEXT NOT NULL,organizer TEXT NOT NULL,category TEXT NOT NULL,
   format TEXT NOT NULL CHECK(format IN ('virtual','physical','hybrid')),
   start_date TEXT NOT NULL,end_date TEXT NOT NULL,venue TEXT,city TEXT,state TEXT,country TEXT,
   url TEXT NOT NULL,description TEXT NOT NULL,audience TEXT,
   contact_name TEXT NOT NULL,contact_email TEXT NOT NULL,image_url TEXT,
   image_blob BLOB,image_type TEXT,featured_requested INTEGER NOT NULL DEFAULT 0,
   status TEXT NOT NULL DEFAULT 'pending',payment_status TEXT NOT NULL DEFAULT 'unpaid',
   featured_until TEXT,gumroad_sale_id TEXT,gumroad_product_id TEXT,paid_at TEXT,
   ticket_cost TEXT NOT NULL DEFAULT 'unknown',ticket_cost_basis TEXT,
   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  for(const c of ["ticket_cost TEXT NOT NULL DEFAULT 'unknown'","ticket_cost_basis TEXT"])
   try{await env.DB.prepare(`ALTER TABLE event_submissions ADD COLUMN ${c}`).run()}catch{}
 })().catch(e=>{eventSchemaReady=null;throw e});
 return eventSchemaReady}
// Admin/event D1 ops retry through the shared-DB overload window
// (2026-12-29 admin events 500: list response also passed {} as the
// HTTP status, so every owner load threw before D1 even mattered).
const d1Retry=fn=>withD1Retry(fn,{attempts:5,baseMs:800});
async function membership(req,env){const u=await user(req,env);if(!u)return{user:null,member:false,owner_access:false};
 if(isOwnerAccess(u.email,env)&&(!clerkEnabled(env)||u.clerk_id))return{user:u,...ownerAccessSummary(env),gumroad_subscription_id:null};
 try{await ensureMembershipSchema(env);const r=await env.DB.prepare("SELECT * FROM memberships WHERE (user_id=? OR email=?) ORDER BY current_period_end DESC").bind(u.id,u.email).first();
 return{user:u,...membershipSummary(r,env),gumroad_subscription_id:r?.gumroad_subscription_id||null}}catch{return{user:u,member:false,owner_access:false,manage_url:gumroadManageUrl(env)}}}
async function session(env,uid){const t=crypto.randomUUID()+crypto.randomUUID();await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,datetime('now','+30 days'))").bind(await sha(t),uid).run();return `eplicant_session=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`}
// D1 failure (e.g. rows-read quota exhausted) -> serve the static
// snapshot for public reads instead of a 500. Never edge-cached (below).
function fallback(p,m,q){const fb=snapshotFallback(p,m,q);
 return fb?J(fb.body,fb.status,{'X-Eplicant-Fallback':'snapshot','Cache-Control':'no-store'}):null}
let filterSchemaReady=null;
function ensureFilterSchema(env){if(!filterSchemaReady)filterSchemaReady=ensureJobFilterSchema(env.DB).catch(()=>{filterSchemaReady=null});return filterSchemaReady}
function ensureVariantsColumn(env){
 return ensureOnce(env,'apply_variants_v1',async()=>{
  try{await env.DB.prepare("ALTER TABLE jobs ADD COLUMN apply_variants TEXT").run()}catch{/* exists */}}).catch(()=>{})}
async function handler({request,env,params,waitUntil}){
 const url=new URL(request.url),p=(params.path||[]).join('/'),q=url.searchParams,m=request.method;
 // CSRF defence-in-depth for cookie-authenticated mutations (legacy
 // session + Clerk __session fallback): browsers always send Origin on
 // POST/DELETE; a cross-site Origin is never legitimate here. Webhooks
 // authenticate with their own secret/signature and are exempt.
 if((m==='POST'||m==='DELETE'||m==='PUT'||m==='PATCH')&&!['gumroad/ping','paystack/webhook','newsletter/plunk-webhook'].includes(p)){
  const origin=request.headers.get('Origin');
  if(origin){let oh=null;try{oh=new URL(origin).host}catch{}
   if(oh!==url.host)return J({error:'Bad origin'},403,{'Cache-Control':'no-store'})}}
 // Guest-post pitch form: email via Plunk, D1 only for rate limiting, so
 // it runs before (and independently of) the database gate below.
 if(p==='write-for-us/pitch'&&m==='POST')return handlePitchRequest(request,env);
 if(!env.DB)return fallback(p,m,q)||J({error:'Database not configured'},503);
 await ensurePrimarySql(env);
 if(p==='jobs'||p.startsWith('jobs/')||p==='companies'||p.startsWith('companies/')){
  // Best-effort only, in parallel: a D1 quota failure here must not
  // block the snapshot fallback inside handler's try/catch.
  await Promise.all([ensureVariantsColumn(env),ensureListingSchema(env).catch(()=>{}),ensureFilterSchema(env).catch(()=>{})]);
  const bf=maybeMaintainJobFilters(env.DB);if(waitUntil)waitUntil(bf)}
 try{
 if(p==='jobs'&&m==='GET'){
  // Deep filters read materialised columns; await one capped backfill
  // chunk first so counts are >0 from the first request after deploy
  // instead of 0 until a background trigger happens to finish.
  if(q.get('salaryMin')||q.get('level')||q.get('sortBy')==='salary'||normalizeEmployment(q.get('jobType')))
    {const bf=await awaitJobFilterBackfill(env.DB,800);if(waitUntil)waitUntil(bf)}
  const w=["archived_at IS NULL","(source IS NULL OR source NOT IN ('himalayas','seed'))","(apply_before_date IS NULL OR apply_before_date>=date('now'))",PRIMARY_SQL],a=[];
  const like=(cols,v)=>{w.push('('+cols.map(c=>`${c} LIKE ? ESCAPE '\\'`).join(' OR ')+')');cols.forEach(()=>a.push('%'+esc(v)+'%'))};
  if(q.get('search'))like(['title','company'],q.get('search')); // never description scan (cost)
  if(q.get('titleAny')){const ts=q.get('titleAny').split('|').filter(Boolean);w.push('('+ts.map(()=>`title LIKE ? ESCAPE '\\'`).join(' OR ')+')');ts.forEach(t=>a.push('%'+esc(t)+'%'))}
  const wantType=normalizeEmployment(q.get('jobType'));
  if(wantType){w.push('employment_norm=?');a.push(wantType)}else if(q.get('jobType')){w.push('job_type=?');a.push(q.get('jobType'))}
  const loc=q.get('location');if(loc){if(loc.toLowerCase()==='remote')w.push("(is_remote=1 OR job_type='Remote' OR location LIKE '%remote%')");else{const sp=locationQuerySql(loc);if(sp)w.push(sp);else like(['location'],loc)}}
  if(q.get('dateRange')){const d={'24h':1,week:7,month:30}[q.get('dateRange')];if(d){w.push("posted_at>=datetime('now',?)");a.push(`-${d} days`)}}
  if(q.get('listingType')==='jobs')w.push("(listing_type IS NULL OR listing_type<>'opportunity')");if(q.get('listingType')==='opportunities')w.push("listing_type='opportunity'");
  if(q.get('opportunityCategory'))like(['category'],q.get('opportunityCategory'));
  if(q.get('category'))like(['category'],q.get('category'));
  if(q.get('company')){w.push('company=?');a.push(q.get('company'))}
  if(q.get('title')){w.push('title=?');a.push(q.get('title'))}
  if(q.get('salary')==='1')w.push("(salary IS NOT NULL AND salary<>'')");
  // Minimum-salary semantics: the job pays at least $X, i.e. the stated
  // USD range STARTS at or above X (salary_min_usd). Fallback to max
  // only when no min was parsed. (Was salary_max_usd>=X: a $50k-$200k
  // job passed a $150k "minimum" filter it does not meet.)
  const salaryMin=SALARY_FLOORS.includes(+q.get('salaryMin'))?+q.get('salaryMin'):0;if(salaryMin){w.push('(salary_min_usd>=? OR ((salary_min_usd IS NULL OR salary_min_usd=0) AND salary_max_usd>=?))');a.push(salaryMin,salaryMin)}
  if(SENIORITIES.includes(q.get('level'))){w.push('seniority=?');a.push(q.get('level'))}
  if(q.get('worldwide')==='1')w.push(WORLDWIDE_SQL);
  if(q.get('region')==='us')w.push(US_SQL);
  if(q.get('region')==='non-us')w.push("(location IS NULL OR NOT "+US_SQL+")");
  const page=Math.max(1,+q.get('page')||1),size=Math.min(50,Math.max(1,+q.get('pageSize')||12)),sort=q.get('sortBy')==='closing'?'apply_before_date':q.get('sortBy')==='salary'?'salary_max_usd':'posted_at';
  // countOnly=1: total without the row query; count=0: rows without the
  // COUNT(*) scan (similar-jobs). Both halve the D1 rows read per call.
  const agg=q.get('count')==='0'?null:await withD1Retry(()=>env.DB.prepare(`SELECT COUNT(*) n,MAX(updated_at) count_updated_at,MAX(created_at) count_created_at FROM jobs WHERE ${w.join(' AND ')}`).bind(...a).first(),{attempts:3,baseMs:400});
  const total=agg?agg.n:null,countUpdatedAt=agg?(agg.count_updated_at||agg.count_created_at||null):null;
  if(q.get('countOnly')==='1')return J({jobs:[],totalCount:total,totalPages:Math.ceil(total/size),countUpdatedAt});
  const {results}=await withD1Retry(()=>env.DB.prepare(`SELECT ${COLS} FROM jobs WHERE ${w.join(' AND ')} ORDER BY (is_featured=1 AND featured_until>CURRENT_TIMESTAMP) DESC,${sort==='apply_before_date'?'apply_before_date IS NULL,apply_before_date ASC':sort==='salary_max_usd'?'salary_max_usd DESC,posted_at DESC,created_at DESC':'posted_at DESC,created_at DESC'} LIMIT ? OFFSET ?`).bind(...a,size,(page-1)*size).all(),{attempts:3,baseMs:400});
  const mem=await membership(request,env);const gated=results.map(r=>gateJob(job(r),mem.member));return J({jobs:gated,member:mem.member,totalCount:total,totalPages:total==null?null:Math.ceil(total/size),countUpdatedAt},200,gated.some(j=>j.free_for_all)?{'X-Eplicant-No-Cache':'1'}:{})}
 if(p.startsWith('jobs/')&&m==='GET'){const key=decodeURIComponent(p.slice(5));let r=await env.DB.prepare(`SELECT ${COLS} FROM jobs WHERE slug=?`).bind(key).first();if(!r)r=await env.DB.prepare(`SELECT ${COLS} FROM jobs WHERE id=?`).bind(key).first();if(!r||r.source==='himalayas'||r.source==='seed'||r.listing_type==='opportunity')return J({error:'Job not found'},404);
  // Closed jobs stay readable for 20 days (Closed banner, noindex, no
  // apply link), then 410 until cleanup deletes the row.
  const closedAt=r.payment_status==='pending'?null:r.archived_at?(r.closed_at||r.archived_at):(r.apply_before_date&&String(r.apply_before_date).slice(0,10)<new Date().toISOString().slice(0,10)?r.apply_before_date:null);
  if(closedAt&&Date.parse(closedAt)<Date.now()-20*24*60*60*1000)return J({error:'Job closed and removed'},410,{'X-Robots-Tag':'noindex'});
  const mem=await membership(request,env);const gated=gateJob(job(r),mem.member);return J(gated,200,gated.free_for_all||gated.is_closed?{'X-Eplicant-No-Cache':'1'}:{})}
 if(p==='jobs'&&m==='POST'){if(!await rateLimitOk(env,'job-submit:'+clientIp(request),10,86400))return J({error:'Too many submissions today'},429);
  const d=await request.json().catch(()=>({}));
  for(const f of['title','company','location','job_type','description','submitter_email'])if(!d[f]||typeof d[f]!=='string')return J({error:`Missing ${f}`},400);
  const caps={title:200,company:200,location:200,job_type:80,category:120,description:30000,apply_url:2000,salary:200,submitter_email:254};
  for(const[f,max]of Object.entries(caps))if(d[f]&&String(d[f]).length>max)return J({error:`${f} is too long`},400);
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.submitter_email.trim()))return J({error:'Valid submitter email required'},400);
  if(d.apply_url&&!/^(https:\/\/|mailto:)/i.test(d.apply_url.trim()))return J({error:'Apply URL must be https or mailto'},400);
  if(d.listing_type&&!['job','opportunity'].includes(d.listing_type))return J({error:'Bad listing type'},400);
  d.submitter_email=d.submitter_email.trim().toLowerCase();if(d.apply_url)d.apply_url=d.apply_url.trim();
  if(!gumroadListingEnabled(env,'job'))return J({error:'Job posting checkout is not configured yet'},503);
  const sc=normalizeSubmissionContacts(d.contacts);if(sc.error)return J({error:sc.error},400);
  await ensureListingSchema(env);
  const id=crypto.randomUUID(),slug=await uniqueJobSlug(env.DB,d.title,d.company),u=await user(request,env);
  // Optional company website (no logo upload): the listing mark is that
  // site's favicon, same as paid company listings. Invalid/absent -> null
  // and the client falls back to initials; never guess from the name here.
  const companyLogo=websiteFaviconUrl(d.company_website);
  const ff=jobFilterFields({title:d.title,salary:d.salary,job_type:d.job_type});
  await env.DB.prepare(`INSERT INTO jobs(id,title,company,company_logo,location,job_type,category,description,clean_description,apply_url,url,salary,submitter_email,is_remote,listing_type,source,payment_status,posted_at,slug,owner_id,archived_at,is_featured,salary_min_usd,salary_max_usd,seniority,employment_norm) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,'user_submission','pending',CURRENT_TIMESTAMP,?,?,CURRENT_TIMESTAMP,0,?,?,?,?)`).bind(id,d.title,d.company,companyLogo,d.location,d.job_type,d.category||null,d.description,d.description,d.apply_url,d.apply_url,d.salary||null,d.submitter_email,d.listing_type||'job',slug,u?.id||null,ff.salary_min_usd,ff.salary_max_usd,ff.seniority,ff.employment_norm).run();
  const contacts_stored=await storeSubmissionContacts(env,id,d.company,sc.contacts);
  const checkout_url=gumroadListingCheckoutUrl(env,'job',id,d.submitter_email);
  return J({ok:true,id,slug,contacts_stored,checkout_url,authorization_url:checkout_url,price_usd:LISTINGS.job.usd,days:LISTINGS.job.days},201)}
 if(p==='companies'||p.startsWith('companies/')){
  const slugify=companySlug;
  const single=p.startsWith('companies/');
  const search=(q.get('search')||'').toLowerCase();
  // Permanent directory from the materialised agg (full ~14k list, true
  // total): a cold isolate reads one agg_cache row instead of merging
  // directory+live+profiles per request and falling back to the capped
  // snapshot sample. Pagination slices BEFORE profile/contact
  // enrichment, so limit=1 never enriches 14k companies.
  const pageLimit=single?1:Math.min(45000,Math.max(1,parseInt(q.get('limit'),10)||1000));
  const pageOffset=single?0:Math.max(0,parseInt(q.get('offset'),10)||0);
  const directory=await companiesDirectory(env,waitUntil);
  let filtered=directory;
  if(single){const slug=decodeURIComponent(p.slice(10));
   filtered=directory.filter(c=>c.slug===slug);
   if(!filtered.length)return J({error:'Company not found'},404)}
  else if(search){
   // City/country matches come from seed profiles + a light profile
   // query; name matches scan the in-memory directory only.
   const placeSlugs=new Set();
   for(const c of Object.values(enrichment.companies||{}))
    if(c.company&&[c.city,c.country].some(v=>(v||'').toLowerCase().includes(search)))placeSlugs.add(slugify(c.company));
   try{const{results:pr}=await env.DB.prepare("SELECT slug FROM company_profiles WHERE instr(lower(COALESCE(city,'')),?)>0 OR instr(lower(COALESCE(country,'')),?)>0").bind(search,search).all();
    for(const r of pr)placeSlugs.add(r.slug)}catch{/* seed only */}
   filtered=directory.filter(c=>c.company.toLowerCase().includes(search)||placeSlugs.has(c.slug))}
  const total=filtered.length;
  const pageRows=filtered.slice(pageOffset,pageOffset+pageLimit);
  // Enrich only the page: seed profiles from the bundle, DB profiles/
  // founders/HR by slug/company IN-chunks for small pages, full tables
  // (3 queries, indexed merge) only for directory-sized pages.
  let profiles={...(enrichment.companies||{})};
  for(const c of Object.values(profiles))if(c.company)profiles[slugify(c.company)]??=c;
  const foundersByCompany=new Map(),hrByCompany=new Map();
  const indexByCompany=(map,rows)=>{for(const f of rows){if(!map.has(f.company))map.set(f.company,[]);map.get(f.company).push(f)}};
  try{
   let pr=[],fr=[],hr=[];
   if(pageRows.length>2000){
    pr=(await env.DB.prepare("SELECT * FROM company_profiles").all()).results||[];
    fr=(await env.DB.prepare("SELECT * FROM company_founders").all()).results||[];
    try{hr=(await env.DB.prepare("SELECT * FROM company_hiring_managers").all()).results||[]}catch{/* migration 0012 pending */}
   }else{
    const chunked=async(sql,values)=>{const out=[];
     for(let i=0;i<values.length;i+=90){const part=values.slice(i,i+90);
      try{out.push(...((await env.DB.prepare(sql.replace('?',part.map(()=>'?').join(','))).bind(...part).all()).results||[]))}catch{/* table absent */}}
     return out};
    pr=await chunked("SELECT * FROM company_profiles WHERE slug IN (?)",pageRows.map(c=>c.slug));
    fr=await chunked("SELECT * FROM company_founders WHERE company IN (?)",pageRows.map(c=>c.company));
    hr=await chunked("SELECT * FROM company_hiring_managers WHERE company IN (?)",pageRows.map(c=>c.company));
   }
   indexByCompany(foundersByCompany,fr);indexByCompany(hrByCompany,hr);
   for(const r of pr)profiles[r.slug]={...profiles[r.slug],
    ...Object.fromEntries(Object.entries(r).filter(([,v])=>v!=null))};
  }catch{/* migration 0005 not applied yet: seed data only */}
  const mergeContacts=(seedList,rows)=>{const by=new Map((seedList||[]).map(f=>[String(f.name||'').toLowerCase(),{...f}]));
   for(const f of rows||[]){const k=String(f.name||'').toLowerCase();
    by.set(k,{...by.get(k),...Object.fromEntries(Object.entries(f).filter(([,v])=>v!=null))})}
   return [...by.values()]};
  const mem=await membership(request,env);
  // Paid $25 featured job (?job=<slug|id> from its job page): founder/HR
  // contacts for that company are free for everyone for the 30 featured
  // days, incl. contacts the employer supplied with the submission.
  // Scoped to that job context — company page/list stay members-only.
  let jobCtx=null,subContacts=[];
  if(q.get('job')){try{await ensureListingSchema(env);
   jobCtx=await env.DB.prepare("SELECT id,company,is_featured,featured_until,payment_status,archived_at FROM jobs WHERE slug=? OR id=?").bind(q.get('job'),q.get('job')).first();
   if(jobCtx)subContacts=(await env.DB.prepare("SELECT role,name,title,email,linkedin_url FROM job_submission_contacts WHERE job_id=?").bind(jobCtx.id).all()).results||[];
  }catch{jobCtx=null;subContacts=[]}}
  const freeCtx=!!jobCtx&&!jobCtx.archived_at&&isPaidFeaturedFree(jobCtx);
  const mergeSub=(list,role)=>{const extra=subContacts.filter(c=>c.role===role&&(c.name||c.email||c.linkedin_url))
    .map(c=>({name:c.name||c.title||(role==='founder'?'Founder':'Hiring manager'),title:c.title||null,email:c.email||null,linkedin_url:c.linkedin_url||null}));
   const seen=new Set((list||[]).map(f=>String(f.name||'').toLowerCase()));
   return [...(list||[]),...extra.filter(f=>!seen.has(f.name.toLowerCase()))]};
  const out=pageRows.map(r=>{const e=profiles[r.slug]||profiles[slugify(r.company)]||{};
   const isCtx=!!jobCtx&&slugify(jobCtx.company)===slugify(r.company);
   const unlock=mem.member||(isCtx&&freeCtx);
   let founders=mergeContacts(e.founders,foundersByCompany.get(r.company));
   let hiring=mergeContacts(e.hiring_managers,hrByCompany.get(r.company));
   if(isCtx&&unlock){founders=mergeSub(founders,'founder');hiring=mergeSub(hiring,'hr')}
   return{...r,slug:r.slug||slugify(r.company),
   website_url:e.website_url||null,linkedin_url:e.linkedin_url||null,careers_url:e.careers_url||null,
   office_address:e.office_address||null,city:e.city||null,country:e.country||null,founders:single?gateFounders(founders,unlock):contactSummary(founders),hiring_managers:single?gateContacts(hiring,unlock):contactSummary(hiring),member:mem.member,free_for_all:isCtx&&freeCtx}});
  if(single){const co=out[0];
   // Live-listing evidence for the company page (same computation as the
   // SSR page). Failure -> evidence:null, React hides the numbers.
   let evidence=null;
   try{const{results:rows}=await env.DB.prepare(`SELECT id,slug,title,location,salary,posted_at,created_at,updated_at FROM jobs WHERE ${LIVE_WHERE} AND ${PRIMARY_SQL} AND company=?`).bind(co.company).all();
    evidence=companyEvidenceFromRows(rows)}catch{evidence=null}
   return J({company:{...co,evidence}},200,co.free_for_all?{'X-Eplicant-No-Cache':'1'}:{})}
  return J({companies:out,total,limit:pageLimit,offset:pageOffset})}
 if(p==='categories'){const results=await materialised(env,'categories-v2',3600,async()=>(await env.DB.prepare("SELECT category,COUNT(*) jobs FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND category IS NOT NULL AND category<>'' AND (source IS NULL OR source NOT IN ('himalayas','seed')) AND (listing_type IS NULL OR listing_type<>'opportunity') AND "+PRIMARY_SQL+" GROUP BY category ORDER BY jobs DESC,category ASC LIMIT 200").all()).results||[],{waitUntil,validate:v=>Array.isArray(v)&&v.length>0});return J({categories:results})}
 if(p==='stats'){
  // Canonical live count = primary copies only, same WHERE as the jobs
  // list / SSR homepage. Whole payload materialised in agg_cache with
  // stale-while-refresh; companies = directory agg length, agreeing
  // with /api/companies total by construction. Placeholder-sized
  // payloads (jobs<=2000, the snapshot sample size) are never stored.
  const r=await materialised(env,'stats-v4',1800,async()=>{
   const c=await env.DB.prepare("SELECT COUNT(*) jobs,MAX(CASE WHEN posted_at<=CURRENT_TIMESTAMP THEN posted_at END) last_checked FROM jobs WHERE "+LIVE_WHERE+" AND "+PRIMARY_SQL).first();
   const live=await companiesLive(env,waitUntil);
   const directory=await companiesDirectory(env,waitUntil);
   return{jobs:c.jobs,worldwide:live.reduce((n,x)=>n+(x.worldwide||0),0),companies:directory.length,hiring_companies:live.length,last_checked:c.last_checked}},
   {waitUntil,validate:v=>v.jobs>2000&&v.companies>100});
  return J({jobs:r.jobs,worldwide:r.worldwide||0,companies:r.companies,hiring_companies:r.hiring_companies,lastChecked:r.last_checked})}
 if(p==='category-counts'&&m==='POST'){const d=await request.json().catch(()=>({}));const cats=(Array.isArray(d.categories)?d.categories:[]).slice(0,32).filter(c=>c.slug&&(c.terms||[]).length);
  // One pass over live titles instead of one full scan per category.
  const {results:allRows}=await env.DB.prepare("SELECT company,title,location FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (listing_type IS NULL OR listing_type<>'opportunity') AND (source IS NULL OR source NOT IN ('himalayas','seed')) ORDER BY created_at ASC,id ASC").all();
  // Primary copies only (oldest company+title), matching hub page counts.
  const seenCat=new Set();const results=allRows.filter(r=>{const k=r.company+'\n'+r.title;return seenCat.has(k)?false:(seenCat.add(k),true)});
  const out={};for(const c of cats){const ts=c.terms.filter(Boolean).slice(0,12).map(t=>String(t).toLowerCase());let jobs=0,worldwide=0;
   for(const r of results){const t=(r.title||'').toLowerCase();if(ts.some(term=>t.includes(term))){jobs++;const l=(r.location||'').toLowerCase();if(isWorldwideLocation(r.location))worldwide++}}
   out[c.slug]={jobs,worldwide}}return J({counts:out})}
 if(p==='hub-counts'){const counts=await materialised(env,'hub-counts-v2',3600,async()=>{const {results:allRows}=await env.DB.prepare("SELECT company,title,location FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (listing_type IS NULL OR listing_type<>'opportunity') AND (source IS NULL OR source NOT IN ('himalayas','seed')) AND location IS NOT NULL ORDER BY created_at ASC,id ASC").all();
  const seenHub=new Set();const locs=allRows.filter(r=>{const k=r.company+'\n'+r.title;return seenHub.has(k)?false:(seenHub.add(k),true)}).map(r=>r.location);const counts={};
  for(const h of COUNTRY_HUBS){counts[h.slug]=locs.filter(l=>hubLocationMatches(h.locationQuery,l)).length}
  return counts},{waitUntil,validate:v=>Object.values(v).some(n=>n>0)});return J({counts})}
 if(p==='combo-counts'){const payload=await materialised(env,'combo-counts-v2',3600,async()=>{const {results:allRows}=await env.DB.prepare("SELECT company,title,location FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (listing_type IS NULL OR listing_type<>'opportunity') AND (source IS NULL OR source NOT IN ('himalayas','seed')) ORDER BY created_at ASC,id ASC").all();
  // Primary copies only, same counting as the middleware combo/hub/category
  // gates, so React internal links match the prerender/sitemap thresholds.
  const seenCombo=new Set();const rows=allRows.filter(r=>{const k=r.company+'\n'+r.title;return seenCombo.has(k)?false:(seenCombo.add(k),true)});
  const counts={},hubs={},categories={};
  const comboHubs=COUNTRY_HUBS.filter(h=>!REGION_HUB_SLUGS.has(h.slug));
  const locCache=new Map();const hubsFor=(loc)=>{const k=String(loc??'');if(!locCache.has(k))locCache.set(k,comboHubs.filter(h=>hubLocationMatches(h.locationQuery,k)).map(h=>h.slug));return locCache.get(k)};
  for(const h of COUNTRY_HUBS)hubs[h.slug]=rows.filter(r=>hubLocationMatches(h.locationQuery,r.location)).length;
  for(const c of REMOTE_CATEGORIES)categories[c.slug]=0;
  for(const r of rows){const t=(r.title||'').toLowerCase();const cats=REMOTE_CATEGORIES.filter(c=>c.titleTerms.some(term=>t.includes(term.toLowerCase())));
   for(const c of cats){categories[c.slug]++;for(const hs of hubsFor(r.location)){const k=c.slug+'|'+hs;counts[k]=(counts[k]||0)+1}}}
  return{counts,hubs,categories}},{waitUntil,validate:v=>Object.values(v.hubs||{}).some(n=>n>0)});return J(payload)}
 if(p==='locations'){const {results}=await env.DB.prepare("SELECT location FROM jobs WHERE archived_at IS NULL AND location IS NOT NULL GROUP BY location ORDER BY location LIMIT 500").all();return J({jobLocations:results.map(r=>r.location)})}
 if(p==='salary'){const {results}=await env.DB.prepare("SELECT title,salary,created_at FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND salary IS NOT NULL AND salary<>'' AND (source IS NULL OR source NOT IN ('himalayas','seed')) ORDER BY created_at DESC LIMIT 1000").all();const ds=results.map(r=>r.created_at).sort();return J({rows:results.map(({title,salary})=>({title,salary})),oldest:ds[0]||null,newest:ds.at(-1)||null})}
 if(p==='posts'){const {results}=await env.DB.prepare("SELECT id,slug,title,excerpt,content_markdown,content_html,seo_title,meta_description,cover_image_url,author,category,tags,citations,published_at FROM posts ORDER BY published_at DESC LIMIT 100").all();return J(results.map(post))}
 if(p.startsWith('posts/')){const slug=decodeURIComponent(p.slice(6));const r=await env.DB.prepare("SELECT * FROM posts WHERE slug=?").bind(slug).first();return J(r?post(r):staticPost(slug))}
 if(p==='newsletter'&&m==='GET')return J(await env.DB.prepare("SELECT * FROM newsletters WHERE expires_at IS NULL OR expires_at>=CURRENT_TIMESTAMP ORDER BY created_at DESC LIMIT 1").first());
 // Newsletter subscribe -> self-hosted Plunk (secret key server-side only).
 // D1 keeps the consent record and queues the signup if Plunk is not
 // configured yet or briefly unreachable, so no subscriber is lost during
 // the migration. Owner syncs the queue via admin/newsletter/sync-pending.
 const ensureNewsletterSchema=()=>env.DB.prepare(`CREATE TABLE IF NOT EXISTS newsletter_subscribers(
  email TEXT PRIMARY KEY,status TEXT NOT NULL DEFAULT 'subscribed',source TEXT,signup_page TEXT,
  consent_at TEXT,plunk_contact_id TEXT,plunk_sync_status TEXT NOT NULL DEFAULT 'pending',
  plunk_synced_at TEXT,unsubscribed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run()
  .then(async()=>{for(const c of ['daily_digest INTEGER NOT NULL DEFAULT 0','daily_consent_at TEXT','daily_unsubscribe_token TEXT'])
   try{await env.DB.prepare(`ALTER TABLE newsletter_subscribers ADD COLUMN ${c}`).run()}catch{}});
 if(p==='newsletter/subscribe'&&m==='POST'){
  const origin=request.headers.get('Origin');
  if(origin&&new URL(origin).host!==url.host)return J({error:'Bad origin'},403,{'Cache-Control':'no-store'});
  if(!await rateLimitOk(env,'newsletter:'+clientIp(request),10,3600))return J({error:'Too many signups, try again later'},429,{'Cache-Control':'no-store'});
  const d=await request.json().catch(()=>({}));
  if(d.website||d.company_url)return J({ok:true,subscribed:true},200,{'Cache-Control':'no-store'}); // honeypot
  const email=normalizeEmail(d.email);
  if(!email)return J({error:'Enter a valid email address'},400,{'Cache-Control':'no-store'});
  const source=String(d.source||'newsletter-form').slice(0,80),page=String(d.page||'/newsletter').slice(0,200),daily=d.daily===true;
  const consentAt=new Date().toISOString();
  await ensureNewsletterSchema();
  await env.DB.prepare(`INSERT INTO newsletter_subscribers(email,status,source,signup_page,consent_at,plunk_sync_status,unsubscribed_at,updated_at,daily_digest,daily_consent_at,daily_unsubscribe_token)
   VALUES(?,'subscribed',?,?,?,'pending',NULL,CURRENT_TIMESTAMP,?,?,?)
   ON CONFLICT(email) DO UPDATE SET status='subscribed',source=excluded.source,signup_page=excluded.signup_page,
   consent_at=excluded.consent_at,plunk_sync_status='pending',unsubscribed_at=NULL,updated_at=CURRENT_TIMESTAMP,
   daily_digest=CASE WHEN excluded.daily_digest=1 THEN 1 ELSE newsletter_subscribers.daily_digest END,
   daily_consent_at=COALESCE(excluded.daily_consent_at,newsletter_subscribers.daily_consent_at),
   daily_unsubscribe_token=COALESCE(newsletter_subscribers.daily_unsubscribe_token,excluded.daily_unsubscribe_token)`)
   .bind(email,source,page,consentAt,daily?1:0,daily?consentAt:null,crypto.randomUUID()).run();
  let synced=false;
  try{const out=await subscribeToPlunk(env,{email,source,page,consentAt});synced=out.synced;
   if(synced)await env.DB.prepare("UPDATE newsletter_subscribers SET plunk_sync_status='synced',plunk_contact_id=COALESCE(?,plunk_contact_id),plunk_synced_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE email=?")
    .bind(out.contactId,email).run();
  }catch{await env.DB.prepare("UPDATE newsletter_subscribers SET plunk_sync_status='failed',updated_at=CURRENT_TIMESTAMP WHERE email=?").bind(email).run()}
  return J({ok:true,subscribed:true,daily_digest:daily,provider:'plunk',synced,queued:!synced},201,{'Cache-Control':'no-store'})}
 // Plunk workflow webhook (contact.unsubscribed / contact.subscribed) keeps
 // the D1 consent record in step. Configure a workflow Webhook step with
 // header X-Plunk-Webhook-Secret and body {"email":"{{email}}","event":"contact.unsubscribed"}.
 if(p==='newsletter/daily'&&m==='POST'){const mem=await membership(request,env);
  if(!mem.user)return J({error:'Sign in required'},401,{'Cache-Control':'no-store'});
  const d=await request.json().catch(()=>({})),enabled=d.enabled===true;
  await ensureNewsletterSchema();
  await env.DB.prepare(`INSERT INTO newsletter_subscribers(email,status,source,consent_at,plunk_sync_status,daily_digest,daily_consent_at,daily_unsubscribe_token,updated_at)
   VALUES(?,'subscribed','daily-toggle',?,'pending',?,?,?,CURRENT_TIMESTAMP)
   ON CONFLICT(email) DO UPDATE SET daily_digest=excluded.daily_digest,
   daily_consent_at=CASE WHEN excluded.daily_digest=1 THEN excluded.daily_consent_at ELSE newsletter_subscribers.daily_consent_at END,
   daily_unsubscribe_token=COALESCE(newsletter_subscribers.daily_unsubscribe_token,excluded.daily_unsubscribe_token),updated_at=CURRENT_TIMESTAMP`)
   .bind(mem.user.email,new Date().toISOString(),enabled?1:0,enabled?new Date().toISOString():null,crypto.randomUUID()).run();
  return J({ok:true,daily_digest:enabled},200,{'Cache-Control':'no-store'})}
 if(p==='newsletter/daily/unsubscribe'&&m==='GET'){
  const email=normalizeEmail(q.get('email')),token=String(q.get('token')||'');
  await ensureNewsletterSchema();
  const row=email&&token?await env.DB.prepare("SELECT email FROM newsletter_subscribers WHERE email=? AND daily_unsubscribe_token=?").bind(email,token).first():null;
  if(row)await env.DB.prepare("UPDATE newsletter_subscribers SET daily_digest=0,updated_at=CURRENT_TIMESTAMP WHERE email=?").bind(email).run();
  return new Response(`<!doctype html><title>Daily email</title><p>${row?'You are unsubscribed from the Eplicant daily new-jobs email. The weekly newsletter is separate.':'That unsubscribe link is not valid.'}</p><p><a href="/">Back to Eplicant</a></p>`,{status:row?200:400,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})}
 if(p==='newsletter/plunk-webhook'&&m==='POST'){
  if(!env.PLUNK_WEBHOOK_SECRET||!safeEqual(request.headers.get('x-plunk-webhook-secret')||'',env.PLUNK_WEBHOOK_SECRET))
   return J({error:'Bad secret'},401,{'Cache-Control':'no-store'});
  const d=await request.json().catch(()=>({}));
  const email=normalizeEmail(d.email||d.contact?.email);
  const event=String(d.event||d.type||'');
  if(!email||!['contact.unsubscribed','contact.subscribed'].includes(event))
   return J({ok:true,ignored:true},200,{'Cache-Control':'no-store'});
  await ensureNewsletterSchema();
  const unsub=event==='contact.unsubscribed';
  await env.DB.prepare(`INSERT INTO newsletter_subscribers(email,status,source,plunk_sync_status,unsubscribed_at,updated_at)
   VALUES(?,?,'plunk-webhook','synced',?,CURRENT_TIMESTAMP)
   ON CONFLICT(email) DO UPDATE SET status=excluded.status,unsubscribed_at=excluded.unsubscribed_at,updated_at=CURRENT_TIMESTAMP`)
   .bind(email,unsub?'unsubscribed':'subscribed',unsub?new Date().toISOString():null).run();
  return J({ok:true},200,{'Cache-Control':'no-store'})}
 if(p==='admin/newsletter/status'&&m==='GET'){const mem=await membership(request,env);
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  await ensureNewsletterSchema();
  try{await env.DB.prepare("CREATE TABLE IF NOT EXISTS daily_digest_sends(email TEXT NOT NULL,send_date TEXT NOT NULL,status TEXT NOT NULL,job_count INTEGER NOT NULL DEFAULT 0,error TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(email,send_date))").run()}catch{}
  const counts=await env.DB.prepare("SELECT status,plunk_sync_status,COUNT(*) n FROM newsletter_subscribers GROUP BY status,plunk_sync_status").all();
  const agg=await env.DB.prepare("SELECT SUM(status='subscribed') subscribed,SUM(status='subscribed' AND daily_digest=1) daily_opt_ins FROM newsletter_subscribers").first();
  const sendDate=new Date().toISOString().slice(0,10);
  const todayRows=await env.DB.prepare("SELECT status,COUNT(*) n FROM daily_digest_sends WHERE send_date=? GROUP BY status").bind(sendDate).all().catch(()=>({results:[]}));
  const owner=await env.DB.prepare("SELECT status,daily_digest FROM newsletter_subscribers WHERE email=?").bind(mem.user.email).first();
  return J({plunk_configured:plunkConfig(env).configured,segment_configured:!!plunkConfig(env).segmentId,counts:counts.results,
   subscribed:agg?.subscribed||0,daily_opt_ins:agg?.daily_opt_ins||0,send_date:sendDate,
   daily_today:Object.fromEntries((todayRows.results||[]).map(r=>[r.status,r.n])),
   owner_email:mem.user.email,owner:owner||null},200,{'Cache-Control':'no-store'})}
 if(p==='admin/newsletter/daily-optin-self'&&m==='POST'){const mem=await membership(request,env);
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  await ensureNewsletterSchema();const now=new Date().toISOString();
  await env.DB.prepare(`INSERT INTO newsletter_subscribers(email,status,source,consent_at,plunk_sync_status,daily_digest,daily_consent_at,daily_unsubscribe_token,updated_at)
   VALUES(?,'subscribed','owner-admin',?,'pending',1,?,?,CURRENT_TIMESTAMP)
   ON CONFLICT(email) DO UPDATE SET status='subscribed',daily_digest=1,daily_consent_at=excluded.daily_consent_at,
   daily_unsubscribe_token=COALESCE(newsletter_subscribers.daily_unsubscribe_token,excluded.daily_unsubscribe_token),updated_at=CURRENT_TIMESTAMP`)
   .bind(mem.user.email,now,now,crypto.randomUUID()).run();
  let synced=false;try{const out=await subscribeToPlunk(env,{email:mem.user.email,source:'owner-admin',page:'/admin/newsletter',consentAt:now});synced=out.synced;
   if(synced)await env.DB.prepare("UPDATE newsletter_subscribers SET plunk_sync_status='synced',plunk_contact_id=COALESCE(?,plunk_contact_id),plunk_synced_at=CURRENT_TIMESTAMP WHERE email=?").bind(out.contactId,mem.user.email).run()}catch{}
  return J({ok:true,email:mem.user.email,daily_digest:true,plunk_synced:synced},200,{'Cache-Control':'no-store'})}
 if(p==='admin/newsletter/sync-pending'&&m==='POST'){const mem=await membership(request,env);
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  if(!plunkConfig(env).configured)return J({error:'PLUNK_API_URL / PLUNK_SECRET_KEY not set'},503,{'Cache-Control':'no-store'});
  await ensureNewsletterSchema();
  const {results}=await env.DB.prepare("SELECT email,source,signup_page,consent_at FROM newsletter_subscribers WHERE status='subscribed' AND plunk_sync_status<>'synced' ORDER BY created_at ASC LIMIT 100").all();
  let synced=0,failed=0;
  for(const r of results){try{const out=await subscribeToPlunk(env,{email:r.email,source:r.source,page:r.signup_page,consentAt:r.consent_at});
    await env.DB.prepare("UPDATE newsletter_subscribers SET plunk_sync_status='synced',plunk_contact_id=COALESCE(?,plunk_contact_id),plunk_synced_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE email=?").bind(out.contactId,r.email).run();synced++}
   catch{failed++}}
  return J({ok:true,attempted:results.length,synced,failed},200,{'Cache-Control':'no-store'})}
 if(p==='admin/newsletter/daily-send'&&m==='POST'){const mem=await membership(request,env);
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  const d=await request.json().catch(()=>({}));await ensureNewsletterSchema();
  try{await env.DB.prepare("ALTER TABLE daily_digest_sends ADD COLUMN error TEXT").run()}catch{}
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS daily_digest_sends(email TEXT NOT NULL,send_date TEXT NOT NULL,status TEXT NOT NULL,job_count INTEGER NOT NULL DEFAULT 0,error TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(email,send_date))").run();
  const sendDate=new Date().toISOString().slice(0,10);
  const {results:jobs}=await env.DB.prepare(`SELECT id,slug,title,company,location,salary FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (source IS NULL OR source NOT IN ('himalayas','seed')) AND (listing_type IS NULL OR listing_type<>'opportunity') AND COALESCE(posted_at,created_at)>=datetime('now','-1 day') ORDER BY COALESCE(posted_at,created_at) DESC LIMIT 10`).all();
  if(!jobs.length)return J({ok:true,jobs:0,sent:0,note:'no new jobs'},200,{'Cache-Control':'no-store'});
  const testEmail=normalizeEmail(d.test_email||'');
  const subs=testEmail?[{email:testEmail,daily_unsubscribe_token:''}]:(await env.DB.prepare("SELECT email,daily_unsubscribe_token FROM newsletter_subscribers WHERE daily_digest=1 AND status='subscribed' ORDER BY email LIMIT 200").all()).results;
  let sent=0,failed=0,skipped=0;const errors=[];
  for(const sub of subs){if(!testEmail){const claim=await env.DB.prepare("INSERT OR IGNORE INTO daily_digest_sends(email,send_date,status,job_count) VALUES(?,?,'claimed',?)").bind(sub.email,sendDate,jobs.length).run();
    if(!claim.meta?.changes){const retry=await env.DB.prepare("UPDATE daily_digest_sends SET status='claimed',job_count=?,error=NULL WHERE email=? AND send_date=? AND status IN ('failed','queued_no_provider')").bind(jobs.length,sub.email,sendDate).run();if(!retry.meta?.changes){skipped++;continue}}}
   const msg=buildDailyDigest(jobs,{unsubscribeUrl:`https://eplicant.com/api/newsletter/daily/unsubscribe?email=${encodeURIComponent(sub.email)}&token=${encodeURIComponent(sub.daily_unsubscribe_token||'')}`,dateLabel:sendDate});
   try{const out=await sendViaPlunk(env,{to:sub.email,...msg});if(!out.sent)throw new Error('Plunk not configured');sent++;
    if(!testEmail)await env.DB.prepare("UPDATE daily_digest_sends SET status='sent',error=NULL WHERE email=? AND send_date=?").bind(sub.email,sendDate).run()}
   catch(e){failed++;const detail=`${e?.message||e}${e?.detail?`: ${e.detail}`:''}`.slice(0,500);errors.push({email:sub.email,error:detail});
    if(!testEmail)await env.DB.prepare("UPDATE daily_digest_sends SET status='failed',error=? WHERE email=? AND send_date=?").bind(detail,sub.email,sendDate).run().catch(()=>{})}}
  return J({ok:failed===0,sendDate,jobs:jobs.length,subscribers:subs.length,sent,failed,skipped,errors,test:!!testEmail},200,{'Cache-Control':'no-store'})}
 if((p==='auth/register'||p==='auth/login')&&m==='POST'&&clerkEnabled(env))
  return J({error:'Use the Clerk sign-in on /login'},403,{'Cache-Control':'no-store'});
 if(p==='auth/register'&&m==='POST'){
  if(!await rateLimitOk(env,'auth:'+clientIp(request),20,3600))return J({error:'Too many attempts, try again later'},429,{'Cache-Control':'no-store'});
  const d=await request.json().catch(()=>({}));if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email||'')||(d.password||'').length<8)return J({error:'Valid email and 8+ character password required'},400);
  const salt=crypto.getRandomValues(new Uint8Array(16)),id=crypto.randomUUID();
  try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)").bind(id,d.email.toLowerCase(),b64(salt)+':'+await hash(d.password,salt),d.display_name||null).run()}catch{return J({error:'Could not create that account. If you already have one, sign in instead.'},409)}
  return J({id,email:d.email.toLowerCase()},201,{'Set-Cookie':await session(env,id)})}
 if(p==='auth/login'&&m==='POST'){
  if(!await rateLimitOk(env,'auth:'+clientIp(request),20,3600))return J({error:'Too many attempts, try again later'},429,{'Cache-Control':'no-store'});
  const d=await request.json().catch(()=>({})),u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(String(d.email||'').trim().toLowerCase()).first();
  // Dummy hash for unknown emails so timing does not enumerate accounts.
  if(!u){await hash(String(d.password||''),new Uint8Array(16));return J({error:'Invalid email or password'},401)}
  const[s,h]=u.password_hash.split(':');if(await hash(d.password||'',ub64(s))!==h)return J({error:'Invalid email or password'},401);
  return J({id:u.id,email:u.email,display_name:u.display_name,role:u.role},200,{'Set-Cookie':await session(env,u.id)})}
 if(p==='auth/logout'){const c=(request.headers.get('Cookie')||'').match(/eplicant_session=([^;]+)/);if(c)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(c[1])).run();return J({ok:true},200,{'Set-Cookie':'eplicant_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'})}
 if(p==='auth/providers')return J({clerk:clerkEnabled(env),clerk_publishable_key:clerkEnabled(env)?env.CLERK_PUBLISHABLE_KEY:null,google:!clerkEnabled(env)&&googleEnabled(env),password:!clerkEnabled(env),ai_resume:!!env.DEEPSEEK_API_KEY,monid:!!env.MONID_API_KEY});
 if(p==='auth/google'&&m==='GET'){
  if(clerkEnabled(env)||!googleEnabled(env))return Response.redirect(url.origin+'/login?error=google_not_configured',302);
  const state=crypto.randomUUID(),nonce=crypto.randomUUID();
  return new Response(null,{status:302,headers:{Location:googleAuthUrl(env,url.origin,state,nonce),
   'Set-Cookie':`eplicant_oauth=${state}.${nonce}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600`}})}
 if(p==='auth/google/callback'&&m==='GET'){
  const fail=()=>Response.redirect(url.origin+'/login?error=google_failed',302);
  if(clerkEnabled(env)||!googleEnabled(env)||!q.get('code'))return fail();
  const c=(request.headers.get('Cookie')||'').match(/eplicant_oauth=([^;]+)/);
  const [state,nonce]=(c?.[1]||'').split('.');
  if(!state||state!==q.get('state'))return fail();
  try{
   const idToken=await exchangeGoogleCode(env,url.origin,q.get('code'));
   const g=await verifyGoogleIdToken(idToken,env.GOOGLE_CLIENT_ID,{nonce});
   let u=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(g.email).first();
   if(!u){const id=crypto.randomUUID(),salt=crypto.getRandomValues(new Uint8Array(16));
    await env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)")
     .bind(id,g.email,b64(salt)+':'+await hash(crypto.randomUUID(),salt),g.name).run();u={id}}
   try{await env.DB.prepare("UPDATE users SET google_sub=?,display_name=COALESCE(display_name,?) WHERE id=?")
     .bind(g.sub,g.name,u.id).run()}catch{/* migration 0009 pending */}
   const headers=new Headers({Location:url.origin+'/pricing'});
   headers.append('Set-Cookie',await session(env,u.id));
   headers.append('Set-Cookie','eplicant_oauth=; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
   return new Response(null,{status:302,headers});
  }catch{return fail()}}
 if(p==='auth/me'){const mem=await membership(request,env);return mem.user?J({...mem.user,member:mem.member,owner_access:!!mem.owner_access,plan:mem.plan,status:mem.status,current_period_end:mem.current_period_end,auto_renews:mem.auto_renews,can_unsubscribe:mem.can_unsubscribe,manage_url:mem.manage_url}):J({error:'Not signed in'},401)}
 if(p==='membership/cancel'&&m==='POST'){const mem=await membership(request,env);if(!mem.user)return J({error:'Sign in required'},401);
  if(!mem.can_unsubscribe)return J({ok:true,cancelled:false,manage_url:mem.manage_url,reason:mem.owner_access?'owner_access':mem.plan==='pass'?'pass_no_renew':'not_subscribed',current_period_end:mem.current_period_end});
  const out=await gumroadCancel(env,mem.gumroad_subscription_id);
  return J({ok:true,...out,current_period_end:mem.current_period_end,access_until_period_end:true})}

 // Owner-only: founder email lookups via Monid/findpeople (secret stays
 // server-side). Hard cap 30 calls/day in D1; results upserted to
 // company_profiles/company_founders and merged over the seed at read.
 if(p==='admin/enrich-emails'&&m==='POST'){const mem=await membership(request,env);
  if(!mem.user)return J({error:'Sign in required'},401,{'Cache-Control':'no-store'});
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  if(!env.MONID_API_KEY)return J({error:'MONID_API_KEY not set'},503,{'Cache-Control':'no-store'});
  const body=await request.json().catch(()=>({}));
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS enrichment_email_calls(day TEXT PRIMARY KEY,calls INTEGER NOT NULL DEFAULT 0)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS enrichment_email_attempts(company TEXT NOT NULL,name TEXT NOT NULL,day TEXT NOT NULL,PRIMARY KEY(company,name))`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS company_profiles(company TEXT PRIMARY KEY,slug TEXT UNIQUE NOT NULL,website_url TEXT,linkedin_url TEXT,careers_url TEXT,office_address TEXT,city TEXT,country TEXT,source TEXT,enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS company_founders(id TEXT PRIMARY KEY,company TEXT NOT NULL,name TEXT NOT NULL,title TEXT,linkedin_url TEXT,email TEXT,email_label TEXT,source TEXT,enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(company,name))`).run();
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS company_hiring_managers(id TEXT PRIMARY KEY,company TEXT NOT NULL,name TEXT NOT NULL,title TEXT,linkedin_url TEXT,email TEXT,email_label TEXT,source TEXT,enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(company,name))`).run();
  const day=new Date().toISOString().slice(0,10);
  const used=(await env.DB.prepare("SELECT calls FROM enrichment_email_calls WHERE day=?").bind(day).first())?.calls||0;
  // No targets in body = next seed contacts with no email, skipping
  // anyone already attempted (misses burn Monid quota, never retry).
  let targets=cleanTargets(body);
  if(!targets.length){
   const done=new Set();
   for(const tbl of['company_founders','company_hiring_managers'])
    for(const r of (await env.DB.prepare(`SELECT company,name FROM ${tbl} WHERE email IS NOT NULL`).all()).results||[])
     done.add(r.company.toLowerCase()+'|'+r.name.toLowerCase());
   for(const r of (await env.DB.prepare("SELECT company,name FROM enrichment_email_attempts").all()).results||[])
    done.add(r.company.toLowerCase()+'|'+r.name.toLowerCase());
   targets=cleanTargets({targets:seedTargets(enrichment.companies,done)});}
  const limit=Math.max(1,Math.min(MAX_DAILY_EMAIL_CALLS,Number(body.limit)||3));
  const allowed=Math.min(targets.length,limit,Math.max(0,MAX_DAILY_EMAIL_CALLS-used));
  if(!allowed)return J({ok:true,calls:0,used_today:used,cap:MAX_DAILY_EMAIL_CALLS,stored:0,found:0,verified:0,results:[],note:targets.length?'Daily free cap reached':'No contacts left to look up'},200,{'Cache-Control':'no-store'});
  const batch=targets.slice(0,allowed);
  const out=await findpeopleEmails(env,batch);
  if(out.calls)await env.DB.prepare("INSERT INTO enrichment_email_calls(day,calls) VALUES(?,?) ON CONFLICT(day) DO UPDATE SET calls=calls+excluded.calls").bind(day,out.calls).run();
  let stored=0;
  for(const r of out.results){
   if(r.error!=='rate_limited'&&r.error!=='timeout'&&!String(r.error||'').startsWith('inspect_failed'))
    await env.DB.prepare("INSERT OR IGNORE INTO enrichment_email_attempts(company,name,day) VALUES(?,?,?)").bind(r.company,r.name,day).run();
   if(!r.found)continue;
   const slug=r.slug||r.company.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
   await env.DB.prepare("INSERT INTO company_profiles(company,slug,website_url,source) VALUES(?,?,?,?) ON CONFLICT(company) DO UPDATE SET updated_at=CURRENT_TIMESTAMP").bind(r.company,slug,'https://'+r.domain,'findpeople.so via Monid').run();
   const tbl=r.role==='hiring_manager'?'company_hiring_managers':'company_founders';
   await env.DB.prepare(`INSERT INTO ${tbl}(id,company,name,title,linkedin_url,email,email_label,source) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(company,name) DO UPDATE SET email=excluded.email,email_label=excluded.email_label,source=excluded.source,title=COALESCE(excluded.title,${tbl}.title),linkedin_url=COALESCE(excluded.linkedin_url,${tbl}.linkedin_url),enriched_at=CURRENT_TIMESTAMP`)
    .bind(crypto.randomUUID(),r.company,r.name,r.title||(r.role==='hiring_manager'?'Hiring Manager':'Founder'),r.linkedin_url,r.found.email,r.found.email_label,r.found.source).run();stored++}
  return J({ok:true,endpoint:out.endpoint,inspect:out.inspect||null,calls:out.calls,cost:out.cost,used_today:used+out.calls,cap:MAX_DAILY_EMAIL_CALLS,stored,
   found:out.results.filter(r=>r.found).length,
   verified:out.results.filter(r=>r.found?.email_label==='verified').length,
   likely:out.results.filter(r=>r.found?.email_label==='likely').length,
   results:out.results.map(r=>({company:r.company,name:r.name,role:r.role||'founder',found:!!r.found,email_label:r.found?.email_label||null,error:r.error||null}))},
   200,{'Cache-Control':'no-store'})}
 // Owner-only HR + founder enrichment via Treg Free (:free endpoints,
 // $0, existing key; 30 calls/day per People endpoint shared across
 // roles, 350/day total, 50/hour — treg.to/free verified 2026-12-28).
 // Daily per-endpoint ledger in D1; attempts per company+role once.
 // Verified candidates stored (name/title/LinkedIn, email only when
 // verified), gated to members at read time.
 if(p==='admin/enrich-treg'&&m==='POST'){let stage='auth';
  try{
  const mem=await membership(request,env);
  if(!mem.user)return J({error:'Sign in required'},401,{'Cache-Control':'no-store'});
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  if(!env.TREG_API_KEY)return J({error:'TREG_API_KEY not set'},503,{'Cache-Control':'no-store'});
  stage='parse';
  const body=await request.json().catch(()=>({}));
  const role=body.role==='founder'?'founder':'hr';
  const tbl=role==='founder'?'company_founders':'company_hiring_managers';
  // D1 resilience (2026-12-28: retest died at 'parse' on D1 overload
  // from 5 sequential CREATE TABLEs sharing the DB with ATS ingest /
  // sitemap traffic): one batched DDL round-trip, backoff retry on
  // overload at every D1 step, batched reads and batched store.
  stage='schema';
  await withD1Retry(()=>env.DB.batch([
   env.DB.prepare(`CREATE TABLE IF NOT EXISTS treg_free_calls(day TEXT NOT NULL,endpoint TEXT NOT NULL,calls INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(day,endpoint))`),
   env.DB.prepare(`CREATE TABLE IF NOT EXISTS treg_attempts_v2(company TEXT NOT NULL,role TEXT NOT NULL,day TEXT NOT NULL,PRIMARY KEY(company,role))`),
   env.DB.prepare(`CREATE TABLE IF NOT EXISTS company_profiles(company TEXT PRIMARY KEY,slug TEXT UNIQUE NOT NULL,website_url TEXT,linkedin_url TEXT,careers_url TEXT,office_address TEXT,city TEXT,country TEXT,source TEXT,enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`),
   env.DB.prepare(`CREATE TABLE IF NOT EXISTS company_hiring_managers(id TEXT PRIMARY KEY,company TEXT NOT NULL,name TEXT NOT NULL,title TEXT,linkedin_url TEXT,email TEXT,email_label TEXT,source TEXT,enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(company,name))`),
   env.DB.prepare(`CREATE TABLE IF NOT EXISTS company_founders(id TEXT PRIMARY KEY,company TEXT NOT NULL,name TEXT NOT NULL,title TEXT,linkedin_url TEXT,email TEXT,email_label TEXT,source TEXT,enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(company,name))`),
  ]));
  const day=new Date().toISOString().slice(0,10);
  stage='reset_attempts';
  if(body.reset_attempts)await withD1Retry(()=>env.DB.prepare(`DELETE FROM treg_attempts_v2 WHERE role=? AND company NOT IN (SELECT company FROM ${tbl} WHERE email IS NOT NULL AND email_label='verified')`).bind(role).run());
  stage='ledger_read';
  const [ledgerRows,attemptRows,verifiedRows]=await withD1Retry(()=>env.DB.batch([
   env.DB.prepare("SELECT endpoint,calls FROM treg_free_calls WHERE day=?").bind(day),
   env.DB.prepare("SELECT company FROM treg_attempts_v2 WHERE role=?").bind(role),
   env.DB.prepare(`SELECT company FROM ${tbl} WHERE email IS NOT NULL AND email_label='verified'`),
  ]));
  const used={search:0,email:0,verify:0};
  for(const r of ledgerRows.results||[])used[r.endpoint]=r.calls;
  const allowance=Math.max(0,TREG_FREE_DAILY_PER_ENDPOINT-Math.max(used.search,used.email));
  if(!allowance)return J({ok:true,role,used_today:used,cap_per_endpoint:TREG_FREE_DAILY_PER_ENDPOINT,stored:0,results:[],note:'Treg Free daily People endpoint cap reached (30/day each), resets 00:00 UTC'},200,{'Cache-Control':'no-store'});
  let companies=cleanTregCompanies(body);
  if(!companies.length){
   const done=new Set();
   for(const r of attemptRows.results||[])done.add(r.company.toLowerCase());
   for(const r of verifiedRows.results||[])done.add(r.company.toLowerCase());
   // Currently-hiring signal for targeting (smaller hiring companies
   // first; huge-company chief people officers yielded 0/5 on
   // 2026-12-28). One grouped index scan, cached 15 min in-module so
   // single-company admin requests do not repeat it; non-fatal.
   let hiring={};
   try{
    if(!globalThis.__tregHiring||Date.now()-globalThis.__tregHiring.at>15*60*1000){
     const rows=(await withD1Retry(()=>env.DB.prepare("SELECT company,COUNT(*) c FROM jobs WHERE archived_at IS NULL GROUP BY company").all())).results||[];
     const map={};for(const r of rows)map[String(r.company).toLowerCase()]=r.c;
     globalThis.__tregHiring={at:Date.now(),map};}
    hiring=globalThis.__tregHiring.map;
   }catch{/* ranking falls back to seed signals */}
   companies=tregSeedCompanies(enrichment.companies,done,role,hiring);}
  const limit=Math.max(1,Math.min(TREG_MAX_COMPANIES_PER_RUN,allowance,Number(body.limit)||10));
  const batch=companies.slice(0,limit);
  if(!batch.length)return J({ok:true,role,used_today:used,stored:0,results:[],note:'No seed companies left for Treg '+role+' enrichment'},200,{'Cache-Control':'no-store'});
  stage='treg_calls';
  const out=await tregHrEnrich(env,batch,0,fetch,role,{onCall:async(ep)=>{
    await withD1Retry(()=>env.DB.prepare("INSERT INTO treg_free_calls(day,endpoint,calls) VALUES(?,?,1) ON CONFLICT(day,endpoint) DO UPDATE SET calls=calls+1").bind(day,ep).run());
    used[ep]=(used[ep]||0)+1;}});
  stage='store_results';
  let stored=0,storedVerified=0,storedLikely=0;const stmts=[];
  for(const r of out.results){
   const sysErr=(r.people||[]).some(person=>/HTTP [45]\d\d|d1_overloaded|treg_timeout/.test(person.error||''))||/HTTP [45]\d\d|d1_overloaded|treg_timeout/.test(r.error||'');
   if(!String(r.error||'').startsWith('not_attempted')&&!sysErr)
    stmts.push(env.DB.prepare("INSERT OR IGNORE INTO treg_attempts_v2(company,role,day) VALUES(?,?,?)").bind(r.company,role,day));
   for(const person of r.people||[]){
    if(person.error==='unverified_candidate_skipped')continue;
    const slug=r.slug||r.company.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
    stmts.push(env.DB.prepare("INSERT INTO company_profiles(company,slug,website_url,source) VALUES(?,?,?,?) ON CONFLICT(company) DO UPDATE SET updated_at=CURRENT_TIMESTAMP").bind(r.company,slug,'https://'+r.domain,'Treg Free enrichment'));
    stmts.push(env.DB.prepare(`INSERT INTO ${tbl}(id,company,name,title,linkedin_url,email,email_label,source) VALUES(?,?,?,?,?,?,?,?)
     ON CONFLICT(company,name) DO UPDATE SET email=CASE WHEN ${tbl}.email_label='verified' AND excluded.email_label IS NOT 'verified' THEN ${tbl}.email ELSE COALESCE(excluded.email,${tbl}.email) END,email_label=CASE WHEN ${tbl}.email_label='verified' AND excluded.email_label IS NOT 'verified' THEN 'verified' ELSE COALESCE(excluded.email_label,${tbl}.email_label) END,source=excluded.source,title=COALESCE(excluded.title,${tbl}.title),linkedin_url=COALESCE(excluded.linkedin_url,${tbl}.linkedin_url),enriched_at=CURRENT_TIMESTAMP`)
     .bind(crypto.randomUUID(),r.company,person.name,person.title||(role==='founder'?'Founder':'Human Resources'),person.linkedin_url,person.found?.email||null,person.found?.email_label||null,person.found?.source||'Treg Free (people.search:free)'));stored++;if(person.found?.email_label==='verified')storedVerified++;else if(person.found?.email_label==='likely')storedLikely++}}
  if(stmts.length)await withD1Retry(()=>env.DB.batch(stmts));
  return J({ok:true,role,free:true,spent_usd:out.spent_usd,calls:out.calls,used_today:{search:used.search||0,email:used.email||0,verify:used.verify||0},cap_per_endpoint:TREG_FREE_DAILY_PER_ENDPOINT,processed:out.results.filter(r=>!String(r.error||'').startsWith('not_attempted')).length,companies_remaining:Math.max(0,companies.length-out.results.filter(r=>!String(r.error||'').startsWith('not_attempted')).length),note:out.results.some(r=>String(r.error||'').startsWith('not_attempted'))?'Treg Free limit hit — stopped, retry after reset':null,stored,verified:storedVerified,likely:storedLikely,
   results:out.results.map(r=>({company:r.company,live_jobs:r.live_jobs??null,score:r.score??null,error:r.error||null,people:(r.people||[]).map(person=>({name:person.name,title:person.title,linkedin:!!person.linkedin_url,found:!!person.found,email_label:person.found?.email_label||null,diag:person.diag||null,error:person.error||null}))}))},
   200,{'Cache-Control':'no-store'});
  }catch(e){
   return J({ok:false,error:`enrich-treg failed at ${stage}: ${String(e?.message||e).slice(0,300)}`,stage,d1_overloaded:isD1Overload(e)},500,{'Cache-Control':'no-store'})}}
 // Unlimited resume checks (members + owner), plus free for everyone
 // against a paid $25 featured job during its 30 featured days.
 // Privacy: resume/JD text is processed in-memory only, never written
 // to D1/logs, no-store reply. The free path ignores any client JD and
 // checks against the paid job's own description from D1, so it cannot
 // be used as a free checker for arbitrary jobs.
 if(p==='resume-check/allowance'&&m==='GET'){const mem=await membership(request,env);
  if(!mem.user)return J({error:'Sign in required',free_limit:FREE_RESUME_CHECKS},401,{'Cache-Control':'no-store'});
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS resume_check_usage(email TEXT PRIMARY KEY,used INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
  const row=await env.DB.prepare("SELECT used FROM resume_check_usage WHERE email=?").bind(mem.user.email).first();
  return J({ok:true,member:mem.member,...resumeAllowance(row?.used||0,mem.member)},200,{'Cache-Control':'no-store'})}
 if(p==='resume-check'&&m==='POST'){const mem=await membership(request,env);
  const body=await request.json().catch(()=>({}));
  let v,access=mem.member?'member':'free';
  // Job context: server loads the FULL description from D1 (free readers
  // only see the preview), so checks are against the real post.
  const key=String(body.job_slug||body.job_id||'').trim();
  let jobRow=null;
  if(key){try{await ensureListingSchema(env);
   jobRow=await env.DB.prepare("SELECT id,title,company,description,clean_description,is_featured,featured_until,payment_status,archived_at FROM jobs WHERE slug=? OR id=?").bind(key,key).first();
  }catch{jobRow=null}}
  const paidFree=!!jobRow&&!jobRow.archived_at&&isPaidFeaturedFree(jobRow);
  if(paidFree&&!mem.member)access='paid_job';
  if(jobRow&&!jobRow.archived_at&&(mem.member||access==='paid_job'||mem.user)){
   v=validateInput({resume:body.resume,
    job_description:stripHtml(jobRow.clean_description||jobRow.description||''),
    job_title:`${jobRow.title} at ${jobRow.company}`});
  }else if(mem.member||mem.user){v=validateInput(body)}
  else return J({error:'Sign in for your 2 free resume checks',free_limit:FREE_RESUME_CHECKS},401,{'Cache-Control':'no-store'});
  if(v.error)return J({error:v.error},400,{'Cache-Control':'no-store'});
  // Free account: 2 checks total, counted only on a completed check.
  let allowance=resumeAllowance(0,mem.member);
  if(!mem.member&&access!=='paid_job'){
   await env.DB.prepare("CREATE TABLE IF NOT EXISTS resume_check_usage(email TEXT PRIMARY KEY,used INTEGER NOT NULL DEFAULT 0,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)").run();
   const row=await env.DB.prepare("SELECT used FROM resume_check_usage WHERE email=?").bind(mem.user.email).first();
   allowance=resumeAllowance(row?.used||0,false);
   if(allowance.remaining<=0)return J({error:`You have used your ${FREE_RESUME_CHECKS} free resume checks. A one-time $6 pass gives unlimited checks for 30 days.`,upgrade:'/pricing',...allowance},403,{'Cache-Control':'no-store'});
  }
  // Cost-abuse ceilings: anonymous paid-job checks and member checks
  // both call DeepSeek; without a cap either is a free LLM proxy.
  if(access==='paid_job'&&!mem.user&&!await rateLimitOk(env,'resume-paidjob:'+clientIp(request),10,86400))
   return J({error:'Daily free-check limit reached for this job. Create a free account for 2 more checks.'},429,{'Cache-Control':'no-store'});
  if(mem.member&&!await rateLimitOk(env,'resume-member:'+mem.user.email,200,86400))
   return J({error:'Daily resume-check ceiling reached, try again tomorrow.'},429,{'Cache-Control':'no-store'});
  let result;try{result=await aiCheck(env,v.resume,v.jd,v.jobTitle)}
  catch{result=heuristicCheck(v.resume,v.jd)}
  if(!mem.member&&access!=='paid_job'){
   await env.DB.prepare(`INSERT INTO resume_check_usage(email,used,updated_at) VALUES(?,1,CURRENT_TIMESTAMP)
    ON CONFLICT(email) DO UPDATE SET used=used+1,updated_at=CURRENT_TIMESTAMP`).bind(mem.user.email).run();
   allowance=resumeAllowance(allowance.used+1,false);
  }
  return J({ok:true,unlimited:mem.member,stored:false,access,free_for_all:access==='paid_job',allowance,...result},200,{'Cache-Control':'no-store'})}

 // ---- Remote-work events (Isaac 2026-12-29; paid-only model same day) ----
 // Weekly seeded events publish directly. USER events: no approval and
 // no free listing — a submission is invisible everywhere public until
 // the $25 Gumroad ping confirms payment, then it auto-publishes pinned
 // top/always visible for 30 days. Refund unlists it. Admin only
 // moderates/deletes after the fact; admin can never publish unpaid.
 if(p==='events'&&m==='GET'){await d1Retry(()=>ensureEventSchema(env));
  const{results}=await d1Retry(()=>env.DB.prepare(`SELECT id,title,organizer,category,format,start_date,end_date,venue,city,state,country,url,description,audience,ticket_cost,ticket_cost_basis,image_url,(image_blob IS NOT NULL) has_image,payment_status,featured_until FROM event_submissions WHERE status='approved' AND payment_status='paid' AND end_date>=date('now') ORDER BY start_date ASC LIMIT 200`).all());
  return J({events:results.map(r=>publicEvent(r)),featured:{usd:LISTINGS.event.usd,days:LISTINGS.event.days,enabled:gumroadListingEnabled(env,'event')}})}
 if(p==='events/submit'&&m==='POST'){
  if(!await rateLimitOk(env,'event-submit:'+clientIp(request),10,86400))return J({error:'Too many event submissions today'},429);
  const d=await request.json().catch(()=>({}));
  const v=validateEventSubmission(d);if(v.error)return J({error:v.error},400);
  const img=d.image_data_url?decodeEventImage(d.image_data_url):null;
  if(img?.error)return J({error:img.error},400);
  await ensureEventSchema(env);
  const recent=await env.DB.prepare("SELECT COUNT(*) n FROM event_submissions WHERE contact_email=? AND created_at>datetime('now','-1 day')").bind(v.value.contact_email).first();
  if((recent?.n||0)>=5)return J({error:'Too many event submissions today from this email. Try again tomorrow.'},429);
  const id='EVT-'+crypto.randomUUID().replace(/-/g,'').slice(0,10).toUpperCase(),e=v.value;
  e.featured_requested=1; // every user listing is the paid pinned listing
  await env.DB.prepare(`INSERT INTO event_submissions(id,title,organizer,category,format,start_date,end_date,venue,city,state,country,url,description,audience,ticket_cost,contact_name,contact_email,image_url,image_blob,image_type,featured_requested) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
   .bind(id,e.title,e.organizer,e.category,e.format,e.start_date,e.end_date,e.venue||null,e.city||null,e.state||null,e.country||null,e.url,e.description,e.audience||null,e.ticket_cost,e.contact_name,e.contact_email,img?null:(e.image_url||null),img?img.bytes:null,img?img.type:null,e.featured_requested).run();
  const checkout_url=gumroadListingEnabled(env,'event')
    ?gumroadListingCheckoutUrl(env,'event',id,e.contact_email):null;
  return J({ok:true,id,status:'pending_payment',featured_requested:true,checkout_url,
   price_usd:LISTINGS.event.usd,days:LISTINGS.event.days,
   message:checkout_url
     ?'Submitted — not listed yet. Pay the $25 listing fee on Gumroad now and your event goes live automatically, pinned at the top of the events page and always visible for 30 days. No approval wait; unpaid submissions are never listed.'
     :'Submitted — not listed. Event checkout is not open right now, so no payment was taken and your event is not published. Contact us and we will open checkout for your reference.'},201)}
 if(p.startsWith('events/image/')&&m==='GET'){await ensureEventSchema(env);
  const id=decodeURIComponent(p.slice('events/image/'.length));
  const row=await env.DB.prepare("SELECT image_blob,image_type FROM event_submissions WHERE id=? AND status='approved' AND payment_status='paid'").bind(id).first();
  if(!row?.image_blob)return J({error:'Image not found'},404);
  return new Response(row.image_blob,{headers:{'Content-Type':row.image_type||'image/jpeg','Cache-Control':'public, max-age=86400'}})}
 if(p==='admin/events'&&m==='GET'){const mem=await membership(request,env);
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  await d1Retry(()=>ensureEventSchema(env));
  const{results}=await d1Retry(()=>env.DB.prepare(`SELECT id,title,organizer,category,format,start_date,end_date,venue,city,state,country,url,description,audience,ticket_cost,ticket_cost_basis,contact_name,contact_email,image_url,(image_blob IS NOT NULL) has_image,featured_requested,status,payment_status,featured_until,created_at FROM event_submissions ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END,created_at DESC LIMIT 200`).all());
  return J({events:results},200,{'Cache-Control':'no-store'})}
 if(p.startsWith('admin/events/')){const mem=await membership(request,env);
  if(!mem.owner_access)return J({error:'Owner only'},403,{'Cache-Control':'no-store'});
  await d1Retry(()=>ensureEventSchema(env));
  const rest=p.slice('admin/events/'.length),[id,action]=rest.split('/').map(decodeURIComponent);
  if(action==='image'&&m==='GET'){const row=await d1Retry(()=>env.DB.prepare("SELECT image_blob,image_type FROM event_submissions WHERE id=?").bind(id).first());
   if(!row?.image_blob)return J({error:'Image not found'},404,{'Cache-Control':'no-store'});
   return new Response(row.image_blob,{headers:{'Content-Type':row.image_type||'image/jpeg','Cache-Control':'no-store'}})}
  if(action==='status'&&m==='POST'){const d=await request.json().catch(()=>({}));
   if(d.status!==undefined&&!['approved','rejected','needs_info','pending'].includes(d.status))return J({error:'Bad status'},400);
   if(d.status===undefined&&d.ticket_cost===undefined)return J({error:'Nothing to update'},400);
   if(d.ticket_cost!==undefined&&!EVENT_TICKET_COSTS.includes(d.ticket_cost))return J({error:'Bad ticket cost'},400);
   // Moderation only: restoring a PAID event re-pins it if its window
   // lapsed; an unpaid event can never become public from here (the
   // public query also requires payment_status='paid').
   const r=await d1Retry(()=>env.DB.prepare(`UPDATE event_submissions SET status=COALESCE(?,status),ticket_cost=COALESCE(?,ticket_cost),updated_at=CURRENT_TIMESTAMP,
     featured_until=CASE WHEN ?='approved' AND payment_status='paid' AND (featured_until IS NULL OR featured_until<=CURRENT_TIMESTAMP)
       THEN datetime('now','+${LISTINGS.event.days} days') ELSE featured_until END WHERE id=?`)
    .bind(d.status??null,d.ticket_cost??null,d.status??null,id).run());
   if(!r.meta?.changes)return J({error:'Event not found'},404);
   return J({ok:true,id,status:d.status??undefined,ticket_cost:d.ticket_cost?normalizeTicketCost(d.ticket_cost):undefined})}
  if(!action&&m==='DELETE'){const r=await d1Retry(()=>env.DB.prepare("DELETE FROM event_submissions WHERE id=?").bind(id).run());
   if(!r.meta?.changes)return J({error:'Event not found'},404);
   return J({ok:true,deleted:id})}
  return J({error:'Not found'},404)}
 if(p==='membership/plans')return J({provider:'gumroad',enabled:gumroadEnabled(env),
  plans:Object.fromEntries(Object.entries(PLANS).map(([k,v])=>[k,{usd:v.usd,days:v.days,checkout_url:gumroadCheckoutUrl(env,k)}])),
  sponsored_enabled:gumroadListingEnabled(env,'company'),
  sponsored:{usd:SPONSORED.usd,days:SPONSORED.days,provider:'gumroad'},
  listings:{job:{usd:LISTINGS.job.usd,days:LISTINGS.job.days,enabled:gumroadListingEnabled(env,'job')},
   company:{usd:LISTINGS.company.usd,days:LISTINGS.company.days,enabled:gumroadListingEnabled(env,'company')},
   event:{usd:LISTINGS.event.usd,days:LISTINGS.event.days,enabled:gumroadListingEnabled(env,'event')}}});
 // Sponsored listing checkout (Paystack, no login). Membership is Gumroad.
 const payInit=async(email,key,metadata,callbackPath)=>{
  const charge=paystackCharge(env,key);
  if(!env.PAYSTACK_SECRET_KEY||!charge)return null;
  const reference='epl_'+crypto.randomUUID().replace(/-/g,'');
  const r=await fetch('https://api.paystack.co/transaction/initialize',{method:'POST',
   headers:{Authorization:`Bearer ${env.PAYSTACK_SECRET_KEY}`,'Content-Type':'application/json'},
   body:JSON.stringify({email,amount:charge.amount,currency:charge.currency,reference,
    callback_url:new URL(callbackPath,url.origin).toString(),metadata:{...metadata,email}})});
  const d=await r.json().catch(()=>({}));
  return r.ok&&d.data?.authorization_url?{authorization_url:d.data.authorization_url,reference,...charge}:null};
 if(p==='checkout/sponsored'&&m==='POST'){
  if(!await rateLimitOk(env,'sponsored:'+clientIp(request),10,86400))return J({error:'Too many submissions today'},429);
  const d=await request.json().catch(()=>({}));
  const kind='product',name=String(d.name||'').trim().slice(0,80),
   email=String(d.email||'').trim().toLowerCase(),tagline=String(d.tagline||'').trim().slice(0,140);
  const okUrl=v=>{try{const u=new URL(v);return u.protocol==='https:'?u.toString():null}catch{return null}};
  const website=okUrl(d.website_url),target=d.target_url?okUrl(d.target_url):website;
  if(!name||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||!website||!target)
   return J({error:'Name, valid email and https website are required'},400);
  await ensureListingSchema(env);
  if(!gumroadListingEnabled(env,'company'))return J({error:'Company listing checkout is not configured yet'},503);
  const id=crypto.randomUUID();
  await env.DB.prepare("INSERT INTO sponsored_listings(id,kind,name,website_url,target_url,tagline,email) VALUES(?,?,?,?,?,?,?)")
   .bind(id,kind,name,website,target,tagline||null,email).run();
  const checkout_url=gumroadListingCheckoutUrl(env,'company',id,email);
  await env.DB.prepare("UPDATE sponsored_listings SET amount=?,currency='USD',updated_at=CURRENT_TIMESTAMP WHERE id=?")
   .bind(LISTINGS.company.usd*100,id).run();
  return J({checkout_url,authorization_url:checkout_url,listing_id:id,price_usd:LISTINGS.company.usd,days:LISTINGS.company.days})}
 if(p==='sponsored'&&m==='GET'){try{await ensureListingSchema(env);const{results}=await env.DB.prepare(
   "SELECT id,kind,name,website_url,target_url,tagline,expires_at FROM sponsored_listings WHERE status='active' AND expires_at>CURRENT_TIMESTAMP ORDER BY paid_at DESC LIMIT 12").all();
  return J({listings:results})}catch{return J({listings:[]})}}
 // Apply a confirmed Paystack charge (webhook or verify). Idempotent by reference.
 const applyPayment=async(data)=>{
  const g=paystackGrant(data);if(!g)return{ignored:true};
  const key=g.type==='membership'?g.plan:'sponsored',charge=paystackCharge(env,key);
  if(!charge||g.amount!==charge.amount||g.currency!==charge.currency)return{ignored:true,reason:'amount_mismatch'};
  try{await env.DB.prepare("INSERT INTO paystack_events(reference,type) VALUES(?,?)").bind(g.reference,g.type).run()}
  catch{return{duplicate:true}}
  if(g.type==='sponsored'){
   const r=await env.DB.prepare(`UPDATE sponsored_listings SET status='active',paid_at=CURRENT_TIMESTAMP,
    expires_at=datetime('now','+${SPONSORED.days} days'),paystack_reference=?,updated_at=CURRENT_TIMESTAMP
    WHERE id=? AND status IN ('pending','failed')`).bind(g.reference,g.listing_id).run();
   return{granted:'sponsored',published:!!r.meta?.changes}}
  const u=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(g.email).first();
  const cur=await env.DB.prepare("SELECT current_period_end FROM memberships WHERE email=?").bind(g.email).first();
  const base=Math.max(Date.now(),cur?Date.parse(cur.current_period_end.replace(' ','T')+'Z')||0:0);
  const end=new Date(base+PLANS[g.plan].days*864e5).toISOString();
  await env.DB.prepare(`INSERT INTO memberships(email,user_id,plan,status,current_period_end,paystack_customer_code,paystack_reference,updated_at)
   VALUES(?,?,?,'active',?,?,?,CURRENT_TIMESTAMP)
   ON CONFLICT(email) DO UPDATE SET user_id=COALESCE(excluded.user_id,memberships.user_id),plan=excluded.plan,
   status='active',current_period_end=excluded.current_period_end,
   paystack_customer_code=excluded.paystack_customer_code,paystack_reference=excluded.paystack_reference,
   updated_at=CURRENT_TIMESTAMP`)
   .bind(g.email,u?.id||null,g.plan,end,g.customer_code,g.reference).run();
  return{granted:g.plan,current_period_end:end}};
 if(p==='paystack/webhook'&&m==='POST'){const body=await request.text();
  if(!await verifyPaystackSignature(env.PAYSTACK_SECRET_KEY,request.headers.get('x-paystack-signature'),body))
   return J({error:'Bad signature'},401);
  let ev;try{ev=JSON.parse(body)}catch{return J({error:'Bad JSON'},400)}
  if(ev.event!=='charge.success')return J({ok:true,ignored:true});
  return J({ok:true,...await applyPayment(ev.data||{})})}
 if(p==='paystack/verify'&&m==='GET'){const ref=q.get('reference');if(!ref||!env.PAYSTACK_SECRET_KEY)return J({error:'Missing reference'},400);
  const r=await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
   {headers:{Authorization:`Bearer ${env.PAYSTACK_SECRET_KEY}`}});
  const d=await r.json().catch(()=>({}));
  if(!r.ok||!d.data)return J({error:'Verification failed'},502);
  return J({ok:true,status:d.data.status,...await applyPayment(d.data)})}
 // Gumroad membership ping (sale/refund/cancellation/...). Pings are
 // UNSIGNED and seller_id is public (wrangler.toml), so without the
 // shared secret anyone could forge a sale (free featured listings /
 // membership) or a refund (revoke a victim). Fail closed: set
 // GUMROAD_PING_SECRET as a Pages secret and point every Gumroad ping
 // URL at /api/gumroad/ping?secret=<that secret>.
 if(p==='gumroad/ping'&&m==='POST'){
  if(!env.GUMROAD_PING_SECRET)
   return J({error:'Gumroad ping secret not configured'},503);
  if(!safeEqual(q.get('secret')||'',env.GUMROAD_PING_SECRET))
   return J({error:'Bad secret'},401);
  if(!env.GUMROAD_SELLER_ID)return J({error:'Gumroad not configured'},503);
  const data=parseGumroadPing(await request.text(),request.headers.get('Content-Type')||'');
  const lev=gumroadListingEvent(data,env);
  if(lev){
   if(lev.action==='reject')return J({error:'Seller mismatch'},403);
   if(lev.action==='ignore')return J({ok:true,ignored:true,reason:lev.reason});
   await ensureMembershipSchema(env);await ensureListingSchema(env);await ensureEventSchema(env);
   try{await env.DB.prepare("INSERT INTO gumroad_events(event_key,resource_name,sale_id,subscription_id,email) VALUES(?,?,?,?,?)")
    .bind(lev.event_key,lev.resource_name,lev.sale_id,null,lev.email).run()}
   catch(e){if(/UNIQUE|PRIMARY KEY/i.test(e.message||''))return J({ok:true,duplicate:true})}
   if(lev.action==='revoke'){
    if(lev.type==='job')await env.DB.prepare("UPDATE jobs SET is_featured=0,featured_until=NULL,payment_status='refunded',archived_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND gumroad_sale_id=?").bind(lev.id,lev.sale_id).run();
    else if(lev.type==='event')await env.DB.prepare("UPDATE event_submissions SET status='pending',payment_status='refunded',featured_until=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND gumroad_sale_id=?").bind(lev.id,lev.sale_id).run();
    else await env.DB.prepare("UPDATE sponsored_listings SET status='expired',expires_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND gumroad_sale_id=?").bind(lev.id,lev.sale_id).run();
    return J({ok:true,revoked:lev.type})}
   if(lev.sale_id){try{const bad=await env.DB.prepare(
     "SELECT 1 x FROM gumroad_events WHERE sale_id=? AND resource_name IN ('refund','dispute')").bind(lev.sale_id).first();
    if(bad)return J({ok:true,ignored:true,reason:'already_refunded'})}catch{}}
   let r;
   if(lev.type==='job')r=await env.DB.prepare(`UPDATE jobs SET archived_at=NULL,is_featured=1,
    featured_until=datetime('now','+${LISTINGS.job.days} days'),payment_status='paid',gumroad_sale_id=?,
    posted_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND payment_status IN ('pending','failed')`)
    .bind(lev.sale_id,lev.id).run();
   else if(lev.type==='event')r=await env.DB.prepare(`UPDATE event_submissions SET status='approved',payment_status='paid',
    paid_at=CURRENT_TIMESTAMP,gumroad_sale_id=?,gumroad_product_id=?,featured_requested=1,
    featured_until=datetime('now','+${LISTINGS.event.days} days'),
    updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('pending','approved') AND payment_status IN ('unpaid','failed','refunded')`)
    .bind(lev.sale_id,lev.product_id,lev.id).run();
   else r=await env.DB.prepare(`UPDATE sponsored_listings SET status='active',paid_at=CURRENT_TIMESTAMP,
    expires_at=datetime('now','+${LISTINGS.company.days} days'),gumroad_sale_id=?,gumroad_product_id=?,
    amount=?,currency='USD',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('pending','failed')`)
    .bind(lev.sale_id,lev.product_id,LISTINGS.company.usd*100,lev.id).run();
   if(r.meta?.changes&&lev.type!=='event'){try{const row=lev.type==='job'
     ?await env.DB.prepare("SELECT company,company_logo FROM jobs WHERE id=?").bind(lev.id).first()
     :await env.DB.prepare("SELECT name company,website_url FROM sponsored_listings WHERE id=?").bind(lev.id).first();
    // Paid company listings submit a website, not a logo: the permanent
    // directory mark is that site's favicon.
    if(row)await rememberCompany(env.DB,row.company,row.company_logo||websiteFaviconUrl(row.website_url))}catch{}}
   return J({ok:true,granted:lev.type,published:!!r.meta?.changes})}
  const ev=gumroadEvent(data,env);
  if(ev.action==='reject')return J({error:'Seller mismatch'},403);
  if(ev.action==='ignore')return J({ok:true,ignored:true,reason:ev.reason});
  await ensureMembershipSchema(env);
  try{await env.DB.prepare("INSERT INTO gumroad_events(event_key,resource_name,sale_id,subscription_id,email) VALUES(?,?,?,?,?)")
   .bind(ev.event_key,ev.resource_name,ev.sale_id,ev.subscription_id,ev.email).run()}
  catch(e){if(/UNIQUE|PRIMARY KEY/i.test(e.message||''))return J({ok:true,duplicate:true});
   /* migration 0008 not applied yet: proceed without dedupe */}
  if(ev.action==='revoke'){
   // Only revoke the membership this sale/subscription paid for, when known.
   let r;
   try{r=await env.DB.prepare(`UPDATE memberships SET status=?,current_period_end=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP
    WHERE email=? AND status='active' AND (gumroad_sale_id IS NULL OR gumroad_sale_id=?
     OR (gumroad_subscription_id IS NOT NULL AND gumroad_subscription_id=?))`)
    .bind(ev.reason==='cancel'?'cancelled':'revoked',ev.email,ev.sale_id,ev.subscription_id).run()}
   catch{r=await env.DB.prepare("UPDATE memberships SET status=?,current_period_end=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE email=? AND status='active'")
    .bind(ev.reason==='cancel'?'cancelled':'revoked',ev.email).run()}
   return J({ok:true,revoked:!!r.meta?.changes,reason:ev.reason})}
  // Grant. A refund ping can arrive before its sale ping: never grant a
  // sale already refunded/disputed.
  if(ev.sale_id){try{const bad=await env.DB.prepare(
    "SELECT 1 x FROM gumroad_events WHERE sale_id=? AND resource_name IN ('refund','dispute')").bind(ev.sale_id).first();
   if(bad)return J({ok:true,ignored:true,reason:'already_refunded'})}catch{}}
  const u=await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(ev.email).first();
  const cur=await env.DB.prepare("SELECT current_period_end,status FROM memberships WHERE email=?").bind(ev.email).first();
  const base=Math.max(Date.now(),cur&&cur.status==='active'?Date.parse(cur.current_period_end.replace(' ','T')+'Z')||0:0);
  const end=new Date(base+PLANS[ev.plan].days*864e5).toISOString();
  try{await env.DB.prepare(`INSERT INTO memberships(email,user_id,plan,status,current_period_end,gumroad_sale_id,gumroad_subscription_id,gumroad_product_id,updated_at)
   VALUES(?,?,?,'active',?,?,?,?,CURRENT_TIMESTAMP)
   ON CONFLICT(email) DO UPDATE SET user_id=COALESCE(excluded.user_id,memberships.user_id),plan=excluded.plan,
   status='active',current_period_end=excluded.current_period_end,gumroad_sale_id=excluded.gumroad_sale_id,
   gumroad_subscription_id=excluded.gumroad_subscription_id,gumroad_product_id=excluded.gumroad_product_id,
   updated_at=CURRENT_TIMESTAMP`)
   .bind(ev.email,u?.id||null,ev.plan,end,ev.sale_id,ev.subscription_id,ev.product_id).run()}
  catch(e){try{await env.DB.prepare(`INSERT INTO memberships(email,user_id,plan,status,current_period_end,updated_at)
   VALUES(?,?,?,'active',?,CURRENT_TIMESTAMP)
   ON CONFLICT(email) DO UPDATE SET user_id=COALESCE(excluded.user_id,memberships.user_id),plan=excluded.plan,
   status='active',current_period_end=excluded.current_period_end,updated_at=CURRENT_TIMESTAMP`)
   .bind(ev.email,u?.id||null,ev.plan,end).run()}
   catch(e2){try{await env.DB.prepare("DELETE FROM gumroad_events WHERE event_key=?").bind(ev.event_key).run()}catch{}
    return J({error:'Grant failed, retry'},500)}}
  return J({ok:true,granted:ev.plan,current_period_end:end})}
 const am=p.match(/^jobs\/([^/]+)\/apply$/);if(am&&m==='POST'){const u=await user(request,env);if(!u)return J({error:'Sign in required'},401);const d=await request.json().catch(()=>({}));
  try{await env.DB.prepare("INSERT INTO applications(id,job_id,user_id,cover_letter) VALUES(?,?,?,?)").bind(crypto.randomUUID(),am[1],u.id,d.cover_letter||null).run()}catch{return J({error:'Already applied'},409)}return J({ok:true},201)}
 if(p==='me/applications'){const u=await user(request,env);if(!u)return J({error:'Sign in required'},401);const {results}=await env.DB.prepare("SELECT a.*,j.title,j.company,j.slug FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.user_id=? ORDER BY a.created_at DESC").bind(u.id).all();return J(results)}
 return J({error:'Not found'},404)}catch(e){return fallback(p,m,q)||J({error:'Server error'},500)}
}

/* ---------------------------------------------------------- edge caching
 * Public read endpoints are cached in the Cache API so repeat page views
 * (and crawlers) stop hitting D1: on 2026-12-15 uncached list/count/company
 * scans exhausted the free-tier 5M rows-read/day. Jobs refresh every 2h,
 * so 5-15 min TTLs lose nothing. Auth/application endpoints never cache. */
const CACHE_TTL = [
  [/^jobs$/, 1800], [/^jobs\//, 3600], [/^companies$/, 7200], [/^companies\//, 7200],
  [/^categories$/, 7200], [/^category-counts$/, 7200], [/^hub-counts$/, 7200], [/^combo-counts$/, 7200],
  [/^stats$/, 3600], [/^locations$/, 7200], [/^salary$/, 7200],
  [/^sponsored$/, 300], [/^posts$/, 900], [/^posts\//, 1800], [/^newsletter$/, 900],
];
export async function onRequest(context) {
  const { request, params } = context;
  const p = (params.path || []).join('/');
  const rule = CACHE_TTL.find(([re]) => re.test(p));
  // ?job= company reads are payment-state dependent (paid featured job
  // unlocks contacts): never serve/store them from edge cache.
  const cacheable = rule && !new URL(request.url).searchParams.get('job') && !request.headers.get('Authorization') && !/(eplicant_session|__session)=/.test(request.headers.get('Cookie')||'') && (request.method === 'GET' ||
    (request.method === 'POST' && p === 'category-counts'));
  if (!cacheable || typeof caches === 'undefined') return handler(context);

  const ttl = rule[1];
  let cacheKey;
  if (request.method === 'POST') {
    const body = await request.clone().text();
    cacheKey = new Request(`https://cache.eplicant.internal/api/${p}/${await sha(body)}`);
  } else {
    const url = new URL(request.url);
    // Parameterless aggregates: ignore query entirely so cache-busting
    // params cannot force repeated full D1 scans.
    if(['categories','hub-counts','combo-counts','stats','locations','salary','sponsored','posts','newsletter'].includes(p))url.search='';
    url.searchParams.sort();
    if(['jobs','companies','stats','categories','hub-counts','combo-counts'].includes(p))url.searchParams.set('__v','cost6');for(const k of [...url.searchParams.keys()])if(k.startsWith('utm_')||k==='fbclid'||k==='gclid')url.searchParams.delete(k);
    cacheKey = new Request(url.toString());
  }
  const cache = caches.default;
  const hit = await cache.match(cacheKey).catch(() => null);
  if (hit) return hit;

  const res = await handler(context);
  if (res.status !== 200 || res.headers.get('X-Eplicant-Fallback') || res.headers.get('X-Eplicant-No-Cache')) return res;
  // Never edge-cache an empty jobs list: a transient 0 (e.g. deep-filter
  // backfill not yet populated) would otherwise stick for the TTL+SWR.
  if (p === 'jobs') {
    const peek = await res.clone().text().catch(() => '');
    if (peek.includes('"totalCount":0')) return res;
  }
  const headers = new Headers(res.headers);
  headers.set('Cache-Control',
    `public, max-age=60, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}`);
  const out = new Response(res.body, { status: res.status, headers });
  const put = cache.put(cacheKey, out.clone()).catch(() => {});
  if (context.waitUntil) context.waitUntil(put); else await put;
  return out;
}
