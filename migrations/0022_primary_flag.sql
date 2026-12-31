-- Materialised primary-copy flag (2026-12-31 durable 503 fix).
-- Replaces the correlated NOT EXISTS self-join in hub/count/list scans.
-- Worker self-heals this schema + diff-only backfill (primary-flag.js),
-- so deploy order cannot break reads; this migration is the formal record.
-- Apply: npx wrangler d1 migrations apply eplicant-db --remote
-- Backfill writes ONLY duplicate rows demoted from the DEFAULT 1
-- (primary rows are untouched), batch-capped in the worker.
ALTER TABLE jobs ADD COLUMN is_primary INTEGER NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS jobs_primary_live
  ON jobs (is_primary, archived_at, listing_type, source,
           apply_before_date, is_featured DESC, posted_at DESC)
  INCLUDE (title, company, location, category, salary, slug,
           job_type, created_at, updated_at);

-- Cloudflare cost audit 2026-12-31: job_social_posts platform/status
-- lookups (Buffer selection + overdue check) and lower(company/title)
-- dedupe joins were unindexed scans.
CREATE INDEX IF NOT EXISTS job_social_posts_platform_status
  ON job_social_posts (platform, status, posted_at DESC);
CREATE INDEX IF NOT EXISTS job_social_posts_job_platform
  ON job_social_posts (job_id, platform, status);
CREATE INDEX IF NOT EXISTS jobs_lower_company_title
  ON jobs (lower(company), lower(title));
CREATE INDEX IF NOT EXISTS jobs_primary_featured ON jobs(is_primary, archived_at, is_featured DESC, posted_at DESC);
