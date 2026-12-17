-- Paystack replaces Polar. Memberships gain Paystack identifiers;
-- sponsored listings are paid top cards (hiring or product), 30 days,
-- submitted without an account and published only after payment.
ALTER TABLE memberships ADD COLUMN paystack_customer_code TEXT;
ALTER TABLE memberships ADD COLUMN paystack_reference TEXT;
-- Webhook/verify idempotency: one row per processed Paystack reference.
CREATE TABLE IF NOT EXISTS paystack_events(
 reference TEXT PRIMARY KEY,
 type TEXT,
 processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sponsored_listings(
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN ('hiring','product')),
 name TEXT NOT NULL,
 website_url TEXT NOT NULL,
 target_url TEXT,
 tagline TEXT,
 email TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','failed','expired')),
 paystack_reference TEXT,
 amount INTEGER,
 currency TEXT,
 paid_at TEXT,
 expires_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS sponsored_active ON sponsored_listings(status,expires_at);
