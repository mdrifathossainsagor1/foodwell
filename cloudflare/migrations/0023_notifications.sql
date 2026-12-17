CREATE TABLE app_notifications (
  id TEXT PRIMARY KEY,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('user', 'staff', 'customer')),
  recipient_id TEXT NOT NULL,
  restaurant_id TEXT,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  href TEXT NOT NULL DEFAULT '/',
  created_at TEXT NOT NULL,
  read_at TEXT
);

CREATE INDEX idx_app_notifications_recipient
  ON app_notifications(recipient_type, recipient_id, created_at);

CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  recipient_type TEXT NOT NULL CHECK (recipient_type IN ('user', 'staff', 'customer')),
  recipient_id TEXT NOT NULL,
  subscription_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_push_subscriptions_recipient
  ON push_subscriptions(recipient_type, recipient_id);
