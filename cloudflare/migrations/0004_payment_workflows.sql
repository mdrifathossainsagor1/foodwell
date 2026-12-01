ALTER TABLE orders ADD COLUMN payment_sender_number TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN payment_receiver_number TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS mfs_providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  platform_receive_number TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS restaurant_payment_accounts (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  provider_id TEXT NOT NULL REFERENCES mfs_providers(id),
  receive_number TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (restaurant_id, provider_id)
);

CREATE TABLE IF NOT EXISTS subscription_payments (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  plan_id TEXT NOT NULL REFERENCES plans(id),
  provider_id TEXT NOT NULL REFERENCES mfs_providers(id),
  provider_name TEXT NOT NULL,
  receiver_number TEXT NOT NULL,
  sender_number TEXT NOT NULL,
  transaction_id TEXT NOT NULL COLLATE NOCASE,
  months INTEGER NOT NULL CHECK (months IN (1, 3, 6, 12)),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  owner_note TEXT NOT NULL DEFAULT '',
  review_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled')),
  subscription_event_id TEXT UNIQUE REFERENCES subscription_events(id),
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  UNIQUE (provider_id, transaction_id)
);

CREATE INDEX IF NOT EXISTS idx_restaurant_payment_accounts_provider ON restaurant_payment_accounts(provider_id, is_active);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_status_created ON subscription_payments(status, created_at);
CREATE INDEX IF NOT EXISTS idx_subscription_payments_restaurant ON subscription_payments(restaurant_id, created_at);
