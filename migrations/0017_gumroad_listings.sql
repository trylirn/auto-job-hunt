-- Featured listings via Gumroad: job posting $25 / company listing $49, 30 days.
ALTER TABLE sponsored_listings ADD COLUMN gumroad_sale_id TEXT;
ALTER TABLE sponsored_listings ADD COLUMN gumroad_product_id TEXT;
ALTER TABLE jobs ADD COLUMN gumroad_sale_id TEXT;
CREATE INDEX IF NOT EXISTS jobs_featured_active ON jobs(is_featured, featured_until);
