-- 2027-01-02 live-test fixes: salary_min index for minimum-salary
-- semantics (range starts at/above the floor), agg_cache actually used
-- by materialised() for companies/stats/categories/hub/combo payloads
-- (stale-while-refresh), schema_state cursors for the phased capped
-- job-filter reparse (salary -> unparsed -> employment -> walk).
-- Self-heal in ensureJobFilterSchema mirrors this once, marker-gated.
CREATE INDEX IF NOT EXISTS jobs_salary_min_live
  ON jobs (salary_min_usd DESC, posted_at DESC) WHERE archived_at IS NULL;
CREATE TABLE IF NOT EXISTS agg_cache(key TEXT PRIMARY KEY,payload TEXT,updated_at TEXT);
CREATE TABLE IF NOT EXISTS schema_state(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
