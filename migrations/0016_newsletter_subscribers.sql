-- Newsletter subscribers (Plunk self-hosted is the sending platform;
-- D1 keeps the consent record and queues signups until Plunk syncs).
CREATE TABLE IF NOT EXISTS newsletter_subscribers(
  email TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'subscribed' CHECK(status IN ('subscribed','unsubscribed')),
  source TEXT,
  signup_page TEXT,
  consent_at TEXT,
  plunk_contact_id TEXT,
  plunk_sync_status TEXT NOT NULL DEFAULT 'pending' CHECK(plunk_sync_status IN ('pending','synced','failed')),
  plunk_synced_at TEXT,
  unsubscribed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_sync
  ON newsletter_subscribers(plunk_sync_status, status);
