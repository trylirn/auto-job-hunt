-- Buffer/LinkedIn auto-posting dedupe (worker cron */45 * * * *).
-- One row per (job, platform): the Worker claims a job by inserting a
-- 'pending' row before calling Buffer, then flips it to 'sent'/'failed'.
-- Failed rows stay eligible for retry on the next run; sent/pending rows
-- exclude the job, so a job is never posted twice.
-- Apply after 0001/0002:
--   npx wrangler d1 migrations apply eplicant-db --remote
CREATE TABLE IF NOT EXISTS job_social_posts (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  channel_id TEXT,
  external_post_id TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  posted_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (job_id, platform)
);
CREATE INDEX IF NOT EXISTS job_social_posts_platform_status
  ON job_social_posts (platform, status, created_at DESC);
