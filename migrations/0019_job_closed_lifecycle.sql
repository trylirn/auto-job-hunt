-- Removed/expired jobs are marked closed (archived_at + closed_at),
-- kept 5 days, then deleted by the cleanup task. Worker self-heals
-- this column too (worker/src/job-lifecycle.js), so deploy order is safe.
ALTER TABLE jobs ADD COLUMN closed_at TEXT;
CREATE INDEX IF NOT EXISTS jobs_closed_at ON jobs (archived_at, closed_at);
-- Rows archived before closed_at existed count as closed when archived
-- (pending paid submissions exempt: archived while awaiting payment).
UPDATE jobs SET closed_at = archived_at
WHERE closed_at IS NULL AND archived_at IS NOT NULL
  AND (payment_status IS NULL OR payment_status <> 'pending');
