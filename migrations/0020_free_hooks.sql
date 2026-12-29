-- Free-account hooks (2026-12-29): 5 free resume checks + daily email opt-in.
CREATE TABLE IF NOT EXISTS resume_check_usage(
  email TEXT PRIMARY KEY, used INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS daily_digest_sends(
  email TEXT NOT NULL, send_date TEXT NOT NULL, status TEXT NOT NULL,
  job_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(email, send_date));
-- newsletter_subscribers daily columns are added by self-heal code
-- (ALTER TABLE ... ADD COLUMN daily_digest/daily_consent_at/daily_unsubscribe_token)
-- because the table itself is created at runtime, not by migration.
