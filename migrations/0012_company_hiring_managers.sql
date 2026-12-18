-- Hiring-manager contacts alongside founders (members-only email/LinkedIn,
-- same gating and verified/published/likely labels as company_founders).
CREATE TABLE IF NOT EXISTS company_hiring_managers(
 id TEXT PRIMARY KEY,
 company TEXT NOT NULL REFERENCES company_profiles(company),
 name TEXT NOT NULL, title TEXT, linkedin_url TEXT,
 email TEXT, email_label TEXT CHECK(email_label IN ('verified','published','likely')),
 source TEXT, enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(company,name));
CREATE INDEX IF NOT EXISTS company_hiring_managers_company ON company_hiring_managers(company);
