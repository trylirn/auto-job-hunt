-- Membership moves to Gumroad (USD checkout). Sponsored stays Paystack.
-- Grants/revokes arrive via POST /api/gumroad/ping, keyed by buyer email.
ALTER TABLE memberships ADD COLUMN gumroad_sale_id TEXT;
ALTER TABLE memberships ADD COLUMN gumroad_subscription_id TEXT;
ALTER TABLE memberships ADD COLUMN gumroad_product_id TEXT;
-- Ping idempotency: Gumroad delivers at-least-once and out of order;
-- a refund reuses the sale_id, so dedupe on resource_name + sale_id.
CREATE TABLE IF NOT EXISTS gumroad_events(
 event_key TEXT PRIMARY KEY,
 resource_name TEXT,
 sale_id TEXT,
 subscription_id TEXT,
 email TEXT,
 processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS gumroad_events_sale ON gumroad_events(sale_id);
