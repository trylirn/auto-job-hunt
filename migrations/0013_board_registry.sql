-- Phase 1 remote sourcing scale: ATS board registry + job identity.
-- Additive only. Worker self-seeds ats_boards from bundled curated +
-- Common-Crawl-discovered boards (scripts/discover-ats-boards.mjs) and
-- claims due boards in rotation instead of fetching every board every run.
CREATE TABLE IF NOT EXISTS ats_boards (
  id TEXT PRIMARY KEY,               -- '<source>:<slug>'
  source TEXT NOT NULL,
  slug TEXT NOT NULL,
  company_name TEXT NOT NULL,
  host TEXT,                         -- Personio .com/.de variant
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active','paused','dead')),
  tier TEXT NOT NULL DEFAULT 'B',    -- A curated 2h, B discovered 12h, C low-yield 24h
  fetch_interval_minutes INTEGER NOT NULL DEFAULT 720,
  next_fetch_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_attempt_at TEXT,
  last_success_at TEXT,
  last_http_status INTEGER,
  last_error TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  jobs_seen_last INTEGER,
  remote_jobs_last INTEGER,
  inserted_last INTEGER,
  discovered_via TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (source, slug)
);
CREATE INDEX IF NOT EXISTS ats_boards_due
  ON ats_boards (status, next_fetch_at, tier);

ALTER TABLE jobs ADD COLUMN board_id TEXT;
ALTER TABLE jobs ADD COLUMN canonical_url TEXT;
ALTER TABLE jobs ADD COLUMN canonical_url_hash TEXT;
ALTER TABLE jobs ADD COLUMN fingerprint TEXT;
ALTER TABLE jobs ADD COLUMN last_seen_at TEXT;

CREATE INDEX IF NOT EXISTS jobs_board_last_seen
  ON jobs (board_id, archived_at, last_seen_at);
CREATE INDEX IF NOT EXISTS jobs_fingerprint ON jobs (fingerprint);
-- Cross-source dedupe: same canonical apply URL can only be listed once.
-- Existing rows have NULL hash, so this is safe to create before backfill.
CREATE UNIQUE INDEX IF NOT EXISTS jobs_canonical_url_unique
  ON jobs (canonical_url_hash) WHERE canonical_url_hash IS NOT NULL;
