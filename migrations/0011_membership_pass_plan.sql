-- Fix: 0006 plan CHECK lacked 'pass' ($6 7-day pass grant failed),
-- and membership tables may not exist if 0006/0008 were never applied
-- to D1 (Pages deploys do not run D1 migrations). Code also self-heals
-- this at runtime (ensureMembershipSchema); this migration is the
-- canonical record. Safe to run after the runtime self-heal.
CREATE TABLE IF NOT EXISTS memberships(
 email TEXT PRIMARY KEY,
 user_id TEXT,
 plan TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'active',
 current_period_end TEXT NOT NULL,
 gumroad_sale_id TEXT,
 gumroad_subscription_id TEXT,
 gumroad_product_id TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS gumroad_events(
 event_key TEXT PRIMARY KEY,
 resource_name TEXT,
 sale_id TEXT,
 subscription_id TEXT,
 email TEXT,
 processed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
