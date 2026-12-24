-- Permanent company directory: companies stay listed after their last
-- job expires (jobs still expire/archive/delete normally). Backfill from
-- job history/seed happens in functions/_shared/companies.js on first
-- use, since slugs are computed in JS.
CREATE TABLE IF NOT EXISTS companies(
 slug TEXT PRIMARY KEY,name TEXT NOT NULL,company_logo TEXT,
 first_seen_at TEXT,last_seen_at TEXT,source TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS companies_name ON companies(name);
