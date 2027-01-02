-- 2027-01-02 cost fix: repeated CREATE INDEX self-heal + partial
-- unparsed index rewrites cost ~9.72M writes/day. Drop it, gate
-- self-heal behind a one-time DB marker.
DROP INDEX IF EXISTS jobs_filter_unparsed;
CREATE TABLE IF NOT EXISTS schema_state(key TEXT PRIMARY KEY,value TEXT,updated_at TEXT);
INSERT OR IGNORE INTO schema_state(key,value,updated_at) VALUES('job_filters_v2','done',CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS agg_cache(key TEXT PRIMARY KEY,payload TEXT,updated_at TEXT);
