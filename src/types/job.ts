export interface Job {
  id: string;
  title: string;
  company: string;
  location: string | null;
  job_type: string | null;
  category: string | null;
  description: string | null;
  clean_description: string | null;
  apply_url: string | null;
  url: string;
  source: string | null;
  external_id: string | null;
  posted_at: string | null;
  salary: string | null;
  tags: string[] | null;
  company_logo: string | null;
  is_remote: boolean;
  created_at: string;
  listing_type: string | null;
  slug: string | null;
  updated_at: string;
  apply_before: string | null;
  apply_before_date: string | null;
  archived_at: string | null;
  closed_at?: string | null;
  /** Last seen live on the employer board (freshness badge). */
  last_seen_at?: string | null;
  is_closed?: boolean;
  skills: string[] | null;
  employment_type: string | null;
  is_featured: boolean;
  featured_until: string | null;
  members_only?: boolean;
  /** Employer paid $25 to feature this job: apply link, contacts and
   * resume check are free for everyone until featured_until. */
  free_for_all?: boolean;
  /** Collapsed per-country duplicates: one entry per eligibility
   * label with its direct apply link (url null for non-members). */
  apply_variants?: { location: string | null; url: string | null }[] | null;
}

// Explicit column list for public reads. Sensitive fields (submitter_email,
// payment_id, payment_status) are intentionally excluded — the DB revokes
// SELECT on those columns from anon/authenticated, so `select("*")` would fail.
export const PUBLIC_JOB_COLUMNS =
  "id,title,company,location,job_type,category,description,clean_description,apply_url,url,source,external_id,posted_at,salary,tags,company_logo,is_remote,created_at,listing_type,slug,updated_at,apply_before,apply_before_date,archived_at,closed_at,last_seen_at,skills,employment_type,is_featured,featured_until,apply_variants";
