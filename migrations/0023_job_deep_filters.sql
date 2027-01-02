-- Deep filters D1-safe (2027-01-02): materialised numeric/text columns,
-- parsed once at insert/capped backfill. Reads never scan descriptions.
ALTER TABLE jobs ADD COLUMN salary_min_usd INTEGER;
ALTER TABLE jobs ADD COLUMN salary_max_usd INTEGER;
ALTER TABLE jobs ADD COLUMN seniority TEXT;
ALTER TABLE jobs ADD COLUMN employment_norm TEXT;
CREATE INDEX IF NOT EXISTS jobs_salary_max_live ON jobs (salary_max_usd DESC, posted_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS jobs_seniority_live ON jobs (seniority, posted_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS jobs_employment_live ON jobs (employment_norm, posted_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS jobs_posted_live ON jobs (posted_at DESC) WHERE archived_at IS NULL;
