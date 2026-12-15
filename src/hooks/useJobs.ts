import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { Job } from "@/types/job";
export const HIDDEN_SOURCES=["himalayas"]; export const HIDDEN_SOURCE_FILTER="source.is.null,source.neq.himalayas";
interface P{search?:string;titleAny?:string[];jobType?:string;location?:string;page?:number;pageSize?:number;sortBy?:"posted_at"|"created_at";listingType?:"jobs"|"opportunities";dateRange?:"24h"|"week"|"month"|"";opportunityCategory?:string;region?:"us"|"non-us"|""}
export function useJobs({search="",titleAny=[],jobType="",location="",page=1,pageSize=12,sortBy="posted_at",listingType,dateRange="",opportunityCategory="",region=""}:P={}){
 return useQuery({queryKey:["jobs",search,titleAny.join("|"),jobType,location,page,sortBy,listingType,dateRange,opportunityCategory,region],
 queryFn:()=>{const q=new URLSearchParams({search,jobType,location,page:String(page),pageSize:String(pageSize),sortBy,dateRange,opportunityCategory,region});if(titleAny.length)q.set("titleAny",titleAny.join("|"));if(listingType)q.set("listingType",listingType);return api<{jobs:Job[];totalCount:number;totalPages:number}>(`/api/jobs?${q}`)}})}
export function useJob(id:string){return useQuery({queryKey:["job",id],queryFn:()=>api<Job>(`/api/jobs/${encodeURIComponent(id)}`),enabled:!!id})}
export function useJobBySlug(slug:string){return useQuery({queryKey:["job-slug",slug],queryFn:()=>api<Job>(`/api/jobs/${encodeURIComponent(slug)}`),enabled:!!slug})}
export function useSimilarJobs(job:Job|undefined){return useQuery({queryKey:["similar-jobs",job?.id],queryFn:async()=>{const r=await api<{jobs:Job[]}>(`/api/jobs?pageSize=7&jobType=${encodeURIComponent(job?.job_type||"")}`);return r.jobs.filter(j=>j.id!==job?.id).slice(0,6)},enabled:!!job})}
export function usePrimaryJob(job:Pick<Job,"id"|"company"|"title">|undefined){return useQuery({queryKey:["primary-job",job?.id],queryFn:async()=>{const r=await api<{jobs:Job[]}>(`/api/jobs?search=${encodeURIComponent(job?.title||"")}&pageSize=50`);const m=r.jobs.filter(j=>j.company===job?.company&&j.title===job?.title).sort((a,b)=>a.created_at.localeCompare(b.created_at))[0];return m?{id:m.id,slug:m.slug}:null},enabled:!!job,staleTime:600000})}
