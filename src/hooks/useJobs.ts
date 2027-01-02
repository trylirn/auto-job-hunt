import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Job } from "@/types/job";
export const HIDDEN_SOURCES=["himalayas"]; export const HIDDEN_SOURCE_FILTER="source.is.null,source.neq.himalayas";
interface P{search?:string;titleAny?:string[];jobType?:string;location?:string;page?:number;pageSize?:number;sortBy?:"posted_at"|"created_at"|"closing"|"salary";listingType?:"jobs"|"opportunities";dateRange?:"24h"|"week"|"month"|"";opportunityCategory?:string;region?:"us"|"non-us"|"";category?:string;company?:string;title?:string;worldwide?:boolean;salaryStated?:boolean;salaryMin?:number;level?:string;countOnly?:boolean;noCount?:boolean}
export function useJobs({search="",titleAny=[],jobType="",location="",page=1,pageSize=12,sortBy="created_at",listingType,dateRange="",opportunityCategory="",region="",category="",company="",title="",worldwide=false,salaryStated=false,salaryMin=0,level="",countOnly=false,noCount=false}:P={}){
 return useQuery({queryKey:["jobs",search,titleAny.join("|"),jobType,location,page,pageSize,sortBy,listingType,dateRange,opportunityCategory,region,category,company,title,worldwide,salaryStated,salaryMin,level,countOnly,noCount],staleTime:120000,
 queryFn:()=>{const q=new URLSearchParams({search,jobType,location,page:String(page),pageSize:String(pageSize),sortBy,dateRange,opportunityCategory,region,category,company,title});if(countOnly)q.set("countOnly","1");if(noCount)q.set("count","0");if(titleAny.length)q.set("titleAny",titleAny.join("|"));if(listingType)q.set("listingType",listingType);if(worldwide)q.set("worldwide","1");if(salaryStated)q.set("salary","1");if(salaryMin)q.set("salaryMin",String(salaryMin));if(level)q.set("level",level);return api<{jobs:Job[];totalCount:number;totalPages:number;countUpdatedAt?:string|null}>(`/api/jobs?${q}`)}})}
export function useJob(id:string){return useQuery({queryKey:["job",id],queryFn:()=>api<Job>(`/api/jobs/${encodeURIComponent(id)}`),enabled:!!id})}
export function useJobBySlug(slug:string){return useQuery({queryKey:["job-slug",slug],queryFn:()=>api<Job>(`/api/jobs/${encodeURIComponent(slug)}`),enabled:!!slug})}
export function useSimilarJobs(job:Job|undefined){return useQuery({queryKey:["similar-jobs",job?.id],queryFn:async()=>{const r=await api<{jobs:Job[]}>(`/api/jobs?pageSize=7&count=0&jobType=${encodeURIComponent(job?.job_type||"")}`);return r.jobs.filter(j=>j.id!==job?.id).slice(0,6)},enabled:!!job})}
export function usePrimaryJob(job:Pick<Job,"id"|"company"|"title">|undefined){return useQuery({queryKey:["primary-job",job?.id],queryFn:async()=>{const r=await api<{jobs:Job[]}>(`/api/jobs?company=${encodeURIComponent(job?.company||"")}&title=${encodeURIComponent(job?.title||"")}&pageSize=50&count=0`);const m=r.jobs.filter(j=>j.company===job?.company&&j.title===job?.title).sort((a,b)=>a.created_at.localeCompare(b.created_at))[0];return m?{id:m.id,slug:m.slug}:null},enabled:!!job,staleTime:600000})}
export interface Founder{name:string;title?:string|null;linkedin_url?:string|null;email?:string|null;email_label?:'verified'|'published'|'likely'|null;source?:string|null;contact_locked?:boolean}
export interface CompanyEvidence{live_roles:number;salary_stated:number;eligibility:{worldwide:number;named_place:number;not_stated:number};newest:{title:string;slug:string|null;posted_at:string}|null;categories:{slug:string;name:string;count:number}[];uncategorised:number;latest_update:string|null}
export interface CompanySummary{company:string;company_logo:string|null;jobs:number;worldwide:number;latest_posted_at:string|null;categories:string|null;slug?:string;website_url?:string|null;linkedin_url?:string|null;careers_url?:string|null;office_address?:string|null;city?:string|null;country?:string|null;founders?:Founder[];hiring_managers?:Founder[];member?:boolean;free_for_all?:boolean;last_seen_at?:string|null;evidence?:CompanyEvidence|null}
export function useCompany(slug:string,jobKey?:string){return useQuery({queryKey:["company",slug,jobKey||""],queryFn:()=>api<{company:CompanySummary}>(`/api/companies/${encodeURIComponent(slug)}${jobKey?`?job=${encodeURIComponent(jobKey)}`:""}`).then(d=>d.company),enabled:!!slug,staleTime:jobKey?0:300000})}
export function useCompanies(search=""){return useQuery({queryKey:["companies",search],queryFn:()=>api<{companies:CompanySummary[];total:number;snapshot?:boolean}>(`/api/companies?limit=45000${search?`&search=${encodeURIComponent(search)}`:""}`),staleTime:300000})}
export function useCategories(){return useQuery({queryKey:["categories"],queryFn:()=>api<{categories:{category:string;jobs:number}[]}>("/api/categories"),staleTime:300000})}
export function useCategoryCounts(cats:{slug:string;titleTerms:string[]}[]){
 return useQuery({queryKey:["category-counts",cats.map(c=>c.slug).join(",")],
 queryFn:()=>api<{counts:Record<string,{jobs:number;worldwide:number}>}>("/api/category-counts",{method:"POST",body:JSON.stringify({categories:cats.map(c=>({slug:c.slug,terms:c.titleTerms}))})}),
 staleTime:300000})}
export interface ComboCounts{counts:Record<string,number>;hubs:Record<string,number>;categories:Record<string,number>}
/** Live combo/hub/category counts (primary copies, same counting as the
 * middleware) so React internal links gate at the same thresholds as the
 * prerender/sitemap: combos COMBO_MIN_JOBS, hubs/categories HUB_MIN_JOBS. */
export function useComboCounts(){
 return useQuery({queryKey:["combo-counts"],
 queryFn:()=>api<ComboCounts>("/api/combo-counts"),staleTime:300000})}
