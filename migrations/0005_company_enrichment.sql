CREATE TABLE IF NOT EXISTS company_profiles(
 company TEXT PRIMARY KEY,
 slug TEXT UNIQUE NOT NULL,
 website_url TEXT, linkedin_url TEXT, careers_url TEXT,
 office_address TEXT, city TEXT, country TEXT,
 source TEXT, enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS company_founders(
 id TEXT PRIMARY KEY,
 company TEXT NOT NULL REFERENCES company_profiles(company),
 name TEXT NOT NULL, title TEXT, linkedin_url TEXT,
 email TEXT, email_label TEXT CHECK(email_label IN ('verified','published','likely')),
 source TEXT, enriched_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(company,name));
CREATE INDEX IF NOT EXISTS company_profiles_city ON company_profiles(city);
CREATE INDEX IF NOT EXISTS company_profiles_country ON company_profiles(country);
CREATE INDEX IF NOT EXISTS company_founders_company ON company_founders(company);
