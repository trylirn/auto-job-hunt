-- Optional founder/HR contacts supplied by employers on Post a Job.
-- Stored pending review; not shown publicly or to members automatically.
CREATE TABLE IF NOT EXISTS job_submission_contacts(
 id TEXT PRIMARY KEY,
 job_id TEXT NOT NULL,
 company TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('founder','hr')),
 name TEXT, title TEXT, email TEXT, linkedin_url TEXT,
 status TEXT NOT NULL DEFAULT 'pending_review',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS job_submission_contacts_job ON job_submission_contacts(job_id);
CREATE INDEX IF NOT EXISTS job_submission_contacts_company ON job_submission_contacts(company);
