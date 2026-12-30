-- Buffer candidate cache (2026-12-30): the heavy newest-unposted
-- selection scanned/sorted the whole jobs table every 40-minute slot
-- and died on "D1 DB is overloaded" while fetch slices saturated D1.
-- The Worker seeds this tiny table (~60 rows) only when it runs low
-- and each slot picks from it with point lookups. The Worker also
-- creates it IF NOT EXISTS, so deploy order cannot break posting.
CREATE TABLE IF NOT EXISTS buffer_candidates (
  job_id TEXT PRIMARY KEY,
  title TEXT,
  company TEXT,
  location TEXT,
  category TEXT,
  slug TEXT,
  salary TEXT,
  created_at TEXT,
  posted_at TEXT,
  effective_at TEXT,
  queued_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS buffer_candidates_effective
  ON buffer_candidates (effective_at DESC);
