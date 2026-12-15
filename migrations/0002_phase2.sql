-- Phase 2: automation worker support.
-- Apply after 0001_cloudflare.sql:
--   npx wrangler d1 migrations apply eplicant-db --remote
-- Note: SQLite has no ADD COLUMN IF NOT EXISTS, so this file must run once
-- (wrangler's migration tracking enforces that). The unique index below
-- will fail to build if jobs already contains duplicate (source,
-- external_id) pairs — clean those up first if so; failing loudly is
-- preferable to silently deleting listings in a migration.

-- Dedupe key for ATS imports: INSERT OR IGNORE in the worker relies on this.
-- Partial index so manually submitted jobs (external_id NULL) never collide.
CREATE UNIQUE INDEX IF NOT EXISTS jobs_source_external_id_unique
  ON jobs (source, external_id)
  WHERE external_id IS NOT NULL;

-- Blog/article cover-image prompt (present in the Supabase schema, missing
-- from 0001). cover_image_url already exists in 0001.
ALTER TABLE posts ADD COLUMN cover_image_prompt TEXT;

-- Automation queries: archive by deadline, unfeature, cleanup by age/posted.
CREATE INDEX IF NOT EXISTS jobs_archived_apply_before
  ON jobs (archived_at, apply_before_date);
CREATE INDEX IF NOT EXISTS jobs_featured_until
  ON jobs (is_featured, featured_until);
CREATE INDEX IF NOT EXISTS jobs_created_at
  ON jobs (created_at);
CREATE INDEX IF NOT EXISTS jobs_posted_at
  ON jobs (posted_at);

-- Listing queries in functions/api (live jobs, newest first, by type).
CREATE INDEX IF NOT EXISTS jobs_live_listing_posted
  ON jobs (archived_at, listing_type, posted_at DESC);
CREATE INDEX IF NOT EXISTS jobs_live_category
  ON jobs (archived_at, category);

-- Posts listing (newest first) and category filter.
CREATE INDEX IF NOT EXISTS posts_published_at
  ON posts (published_at DESC);
CREATE INDEX IF NOT EXISTS posts_category_published
  ON posts (category, published_at DESC);

-- One row per automation task run, written best-effort by the worker.
CREATE TABLE IF NOT EXISTS automation_runs (
  id TEXT PRIMARY KEY,
  task TEXT NOT NULL,
  slice INTEGER,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  duration_ms INTEGER,
  summary TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS automation_runs_task_started
  ON automation_runs (task, started_at DESC);
CREATE INDEX IF NOT EXISTS automation_runs_started
  ON automation_runs (started_at DESC);
