-- Paid membership (Polar): gates apply links + founder contacts.
-- Keyed by email so a Polar purchase grants access even before the
-- buyer registers; user_id links once they sign in with that email.
CREATE TABLE IF NOT EXISTS memberships(
 email TEXT PRIMARY KEY,
 user_id TEXT REFERENCES users(id),
 plan TEXT NOT NULL CHECK(plan IN ('week','month','quarter')),
 status TEXT NOT NULL DEFAULT 'active',
 current_period_end TEXT NOT NULL,
 polar_customer_id TEXT,
 polar_subscription_id TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS memberships_user ON memberships(user_id);
CREATE INDEX IF NOT EXISTS memberships_expiry ON memberships(current_period_end);
-- Webhook idempotency: one row per processed Polar event id.
CREATE TABLE IF NOT EXISTS polar_events(
 id TEXT PRIMARY KEY,
 type TEXT,
 processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
