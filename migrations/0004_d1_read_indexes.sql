-- D1 rows-read fix (2026-12-16): on 2026-12-15 the free-tier 5M rows
-- read/day was exhausted by uncached scans. Code-side caching landed with
-- this migration; these indexes kill the remaining per-query scans.
-- Apply: npx wrangler d1 migrations apply eplicant-db --remote
-- (Pages deploys do NOT apply D1 migrations automatically.)

-- Sitemap duplicate check (NOT EXISTS same company+title, oldest wins) and
-- getPrimaryJob: without this, every job-sitemap fetch scanned the whole
-- table once per job (~1M rows read per fetch at ~1k jobs), and every job
-- page scanned it once. INCLUDE keeps the live/expiry filters index-only.
CREATE INDEX IF NOT EXISTS jobs_company_title_created
  ON jobs (company, title, created_at, id)
  INCLUDE (archived_at, source, listing_type, apply_before_date, slug);

-- Company hubs: GROUP BY company aggregation, /companies/:slug lookup and
-- per-company job lists (company = ? ORDER BY posted_at DESC).
CREATE INDEX IF NOT EXISTS jobs_company_live
  ON jobs (company, archived_at, posted_at DESC)
  INCLUDE (company_logo, location, category, listing_type, source,
           apply_before_date, title, salary, slug, created_at);

-- Live list/count scans (homepage, hubs, stats, categories): covering
-- index for the shared live predicates + featured/newest ordering.
CREATE INDEX IF NOT EXISTS jobs_live_cover
  ON jobs (archived_at, listing_type, source, apply_before_date,
           is_featured DESC, posted_at DESC)
  INCLUDE (title, company, location, category, salary, slug, job_type,
           created_at);

-- Buffer poster (newest unposted, every 45 min) and archive/cleanup passes.
CREATE INDEX IF NOT EXISTS jobs_live_created
  ON jobs (archived_at, listing_type, created_at DESC)
  INCLUDE (posted_at, source, apply_before_date, slug);
