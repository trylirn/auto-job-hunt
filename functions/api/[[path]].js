const J=(d,s=200,h={})=>new Response(JSON.stringify(d),{status:s,headers:{'Content-Type':'application/json',...h}});
const parse=v=>{try{return v?JSON.parse(v):null}catch{return null}};
const job=r=>r&&({...r,is_remote:!!r.is_remote,is_featured:!!r.is_featured,tags:parse(r.tags),skills:parse(r.skills)});
const post=r=>r&&({...r,tags:parse(r.tags),citations:parse(r.citations)});
const COLS="id,title,company,location,job_type,category,description,clean_description,apply_url,url,source,external_id,posted_at,salary,tags,company_logo,is_remote,created_at,listing_type,slug,updated_at,apply_before,apply_before_date,archived_at,skills,employment_type,is_featured,featured_until";
const esc=s=>String(s).replace(/[%_\\]/g,'\\$&');
async function hash(pw,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:100000,hash:'SHA-256'},k,256);return btoa(String.fromCharCode(...new Uint8Array(b)))}
const b64=a=>btoa(String.fromCharCode(...a)); const ub64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function sha(s){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
async function user(req,env){const c=(req.headers.get('Cookie')||'').match(/eplicant_session=([^;]+)/);if(!c)return null;return env.DB.prepare("SELECT u.id,u.email,u.display_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>CURRENT_TIMESTAMP").bind(await sha(c[1])).first()}
async function session(env,uid){const t=crypto.randomUUID()+crypto.randomUUID();await env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,datetime('now','+30 days'))").bind(await sha(t),uid).run();return `eplicant_session=${t}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`}
export async function onRequest({request,env,params}){
 if(!env.DB)return J({error:'Database not configured'},503);
 const url=new URL(request.url),p=(params.path||[]).join('/'),q=url.searchParams,m=request.method;
 try{
 if(p==='jobs'&&m==='GET'){const w=["archived_at IS NULL","(source IS NULL OR source<>'himalayas')","(apply_before_date IS NULL OR apply_before_date>=date('now'))"],a=[];
  const like=(cols,v)=>{w.push('('+cols.map(c=>`${c} LIKE ? ESCAPE '\\'`).join(' OR ')+')');cols.forEach(()=>a.push('%'+esc(v)+'%'))};
  if(q.get('search'))like(['title','company','description'],q.get('search'));
  if(q.get('titleAny')){const ts=q.get('titleAny').split('|').filter(Boolean);w.push('('+ts.map(()=>`title LIKE ? ESCAPE '\\'`).join(' OR ')+')');ts.forEach(t=>a.push('%'+esc(t)+'%'))}
  if(q.get('jobType')){w.push('job_type=?');a.push(q.get('jobType'))}
  const loc=q.get('location');if(loc){if(loc.toLowerCase()==='remote')w.push("(is_remote=1 OR job_type='Remote' OR location LIKE '%remote%')");else like(['location'],loc)}
  if(q.get('dateRange')){const d={'24h':1,week:7,month:30}[q.get('dateRange')];if(d){w.push("posted_at>=datetime('now',?)");a.push(`-${d} days`)}}
  if(q.get('listingType')==='jobs')w.push("(listing_type IS NULL OR listing_type<>'opportunity')");if(q.get('listingType')==='opportunities')w.push("listing_type='opportunity'");
  if(q.get('opportunityCategory'))like(['category'],q.get('opportunityCategory'));
  if(q.get('category'))like(['category'],q.get('category'));
  if(q.get('company')){w.push('company=?');a.push(q.get('company'))}
  if(q.get('salary')==='1')w.push("(salary IS NOT NULL AND salary<>'')");
  if(q.get('worldwide')==='1')w.push("(location LIKE '%worldwide%' OR location LIKE '%global%' OR location LIKE '%anywhere%' OR location LIKE '%work from anywhere%')");
  if(q.get('region')==='us')w.push("(location LIKE '%United States%' OR location LIKE '%USA%' OR location='Global')");
  if(q.get('region')==='non-us')w.push("location NOT LIKE '%United States%' AND location NOT LIKE '%USA%' AND location<>'Global'");
  const page=Math.max(1,+q.get('page')||1),size=Math.min(50,Math.max(1,+q.get('pageSize')||12)),sort=q.get('sortBy')==='created_at'?'created_at':q.get('sortBy')==='closing'?'apply_before_date':'posted_at';
  const total=(await env.DB.prepare(`SELECT COUNT(*) n FROM jobs WHERE ${w.join(' AND ')}`).bind(...a).first()).n;
  const {results}=await env.DB.prepare(`SELECT ${COLS} FROM jobs WHERE ${w.join(' AND ')} ORDER BY is_featured DESC,${sort==='apply_before_date'?'apply_before_date IS NULL,apply_before_date ASC':sort+' DESC'} LIMIT ? OFFSET ?`).bind(...a,size,(page-1)*size).all();
  return J({jobs:results.map(job),totalCount:total,totalPages:Math.ceil(total/size)})}
 if(p.startsWith('jobs/')&&m==='GET'){const key=decodeURIComponent(p.slice(5));const r=await env.DB.prepare(`SELECT ${COLS} FROM jobs WHERE id=? OR slug=?`).bind(key,key).first();return r?J(job(r)):J({error:'Job not found'},404)}
 if(p==='jobs'&&m==='POST'){const d=await request.json();for(const f of['title','company','location','job_type','description','submitter_email'])if(!d[f])return J({error:`Missing ${f}`},400);
  const id=crypto.randomUUID(),slug=(d.title+'-'+d.company).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')+'-'+id.slice(0,6),u=await user(request,env);
  await env.DB.prepare(`INSERT INTO jobs(id,title,company,location,job_type,category,description,clean_description,apply_url,url,salary,submitter_email,is_remote,listing_type,source,payment_status,posted_at,slug,owner_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,1,?,'user_submission','free',CURRENT_TIMESTAMP,?,?)`).bind(id,d.title,d.company,d.location,d.job_type,d.category||null,d.description,d.description,d.apply_url,d.apply_url,d.salary||null,d.submitter_email,d.listing_type||'job',slug,u?.id||null).run();return J({ok:true,id,slug},201)}
 if(p==='companies'){const w=["archived_at IS NULL","(source IS NULL OR source<>'himalayas')","(apply_before_date IS NULL OR apply_before_date>=date('now'))","(listing_type IS NULL OR listing_type<>'opportunity')"],a=[];if(q.get('search')){w.push("company LIKE ? ESCAPE '\\'");a.push('%'+esc(q.get('search'))+'%')}const{results}=await env.DB.prepare(`SELECT company,MAX(company_logo) company_logo,COUNT(*) jobs,SUM(CASE WHEN location LIKE '%worldwide%' OR location LIKE '%global%' OR location LIKE '%anywhere%' THEN 1 ELSE 0 END) worldwide,MAX(posted_at) latest_posted_at,(SELECT GROUP_CONCAT(category) FROM (SELECT DISTINCT category FROM jobs j2 WHERE j2.company=jobs.company AND j2.category IS NOT NULL AND j2.archived_at IS NULL)) categories FROM jobs WHERE ${w.join(' AND ')} GROUP BY company ORDER BY jobs DESC,company ASC LIMIT 500`).bind(...a).all();return J({companies:results})}
 if(p==='categories'){const{results}=await env.DB.prepare("SELECT category,COUNT(*) jobs FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND category IS NOT NULL AND category<>'' AND (source IS NULL OR source<>'himalayas') GROUP BY category ORDER BY jobs DESC,category ASC LIMIT 200").all();return J({categories:results})}
 if(p==='stats'){const r=await env.DB.prepare("SELECT COUNT(*) jobs,SUM(CASE WHEN location LIKE '%worldwide%' OR location LIKE '%global%' OR location LIKE '%anywhere%' THEN 1 ELSE 0 END) worldwide,COUNT(DISTINCT company) companies,MAX(updated_at) last_checked FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (source IS NULL OR source<>'himalayas')").first();return J({jobs:r.jobs,worldwide:r.worldwide||0,companies:r.companies,lastChecked:r.last_checked})}
 if(p==='category-counts'&&m==='POST'){const d=await request.json().catch(()=>({}));const cats=Array.isArray(d.categories)?d.categories.slice(0,20):[];const out={};for(const c of cats){const ts=(c.terms||[]).filter(Boolean).slice(0,12);if(!c.slug||!ts.length)continue;const w=ts.map(()=>`title LIKE ? ESCAPE '\\'`).join(' OR ');const a=ts.map(t=>'%'+esc(t)+'%');const r=await env.DB.prepare(`SELECT COUNT(*) jobs,SUM(CASE WHEN location LIKE '%worldwide%' OR location LIKE '%global%' OR location LIKE '%anywhere%' THEN 1 ELSE 0 END) worldwide FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND (listing_type IS NULL OR listing_type<>'opportunity') AND (source IS NULL OR source<>'himalayas') AND (${w})`).bind(...a).first();out[c.slug]={jobs:r.jobs,worldwide:r.worldwide||0}}return J({counts:out})}
 if(p==='locations'){const {results}=await env.DB.prepare("SELECT DISTINCT location FROM jobs WHERE archived_at IS NULL AND location IS NOT NULL ORDER BY location LIMIT 2000").all();return J({jobLocations:results.map(r=>r.location)})}
 if(p==='salary'){const {results}=await env.DB.prepare("SELECT title,salary,created_at FROM jobs WHERE archived_at IS NULL AND (apply_before_date IS NULL OR apply_before_date>=date('now')) AND salary IS NOT NULL AND (source IS NULL OR source<>'himalayas') ORDER BY created_at DESC LIMIT 2000").all();const ds=results.map(r=>r.created_at).sort();return J({rows:results.map(({title,salary})=>({title,salary})),oldest:ds[0]||null,newest:ds.at(-1)||null})}
 if(p==='posts'){const {results}=await env.DB.prepare("SELECT * FROM posts ORDER BY published_at DESC LIMIT 500").all();return J(results.map(post))}
 if(p.startsWith('posts/')){const r=await env.DB.prepare("SELECT * FROM posts WHERE slug=?").bind(decodeURIComponent(p.slice(6))).first();return J(r?post(r):null)}
 if(p==='newsletter')return J(await env.DB.prepare("SELECT * FROM newsletters WHERE expires_at IS NULL OR expires_at>=CURRENT_TIMESTAMP ORDER BY created_at DESC LIMIT 1").first());
 if(p==='auth/register'&&m==='POST'){const d=await request.json();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email||'')||(d.password||'').length<8)return J({error:'Valid email and 8+ character password required'},400);
  const salt=crypto.getRandomValues(new Uint8Array(16)),id=crypto.randomUUID();
  try{await env.DB.prepare("INSERT INTO users(id,email,password_hash,display_name) VALUES(?,?,?,?)").bind(id,d.email.toLowerCase(),b64(salt)+':'+await hash(d.password,salt),d.display_name||null).run()}catch{return J({error:'Email already registered'},409)}
  return J({id,email:d.email.toLowerCase()},201,{'Set-Cookie':await session(env,id)})}
 if(p==='auth/login'&&m==='POST'){const d=await request.json(),u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind((d.email||'').toLowerCase()).first();
  if(!u)return J({error:'Invalid email or password'},401);const[s,h]=u.password_hash.split(':');if(await hash(d.password||'',ub64(s))!==h)return J({error:'Invalid email or password'},401);
  return J({id:u.id,email:u.email,display_name:u.display_name,role:u.role},200,{'Set-Cookie':await session(env,u.id)})}
 if(p==='auth/logout'){const c=(request.headers.get('Cookie')||'').match(/eplicant_session=([^;]+)/);if(c)await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(c[1])).run();return J({ok:true},200,{'Set-Cookie':'eplicant_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'})}
 if(p==='auth/me'){const u=await user(request,env);return u?J(u):J({error:'Not signed in'},401)}
 const am=p.match(/^jobs\/([^/]+)\/apply$/);if(am&&m==='POST'){const u=await user(request,env);if(!u)return J({error:'Sign in required'},401);const d=await request.json().catch(()=>({}));
  try{await env.DB.prepare("INSERT INTO applications(id,job_id,user_id,cover_letter) VALUES(?,?,?,?)").bind(crypto.randomUUID(),am[1],u.id,d.cover_letter||null).run()}catch{return J({error:'Already applied'},409)}return J({ok:true},201)}
 if(p==='me/applications'){const u=await user(request,env);if(!u)return J({error:'Sign in required'},401);const {results}=await env.DB.prepare("SELECT a.*,j.title,j.company,j.slug FROM applications a JOIN jobs j ON j.id=a.job_id WHERE a.user_id=? ORDER BY a.created_at DESC").bind(u.id).all();return J(results)}
 return J({error:'Not found'},404)}catch(e){return J({error:'Server error'},500)}
}
