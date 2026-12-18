-- Per-country duplicate collapse + staffing/aggregator caps.
-- Collapsed listings keep every eligibility label in jobs.location and
-- every direct apply link in apply_variants (JSON [{location,url}],
-- members-only in the API). Worker/API self-heal the column, so deploy
-- order cannot break reads; this migration is the formal record.
ALTER TABLE jobs ADD COLUMN apply_variants TEXT;
CREATE INDEX IF NOT EXISTS jobs_company_title
  ON jobs (archived_at, company, title);
