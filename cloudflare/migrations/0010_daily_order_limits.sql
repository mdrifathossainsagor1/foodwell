ALTER TABLE plans ADD COLUMN daily_order_limit INTEGER NOT NULL DEFAULT 0
  CHECK (daily_order_limit >= 0);

UPDATE plans SET daily_order_limit = monthly_order_limit;

CREATE TABLE IF NOT EXISTS restaurant_daily_order_usage (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  usage_day TEXT NOT NULL,
  order_count INTEGER NOT NULL DEFAULT 0 CHECK (order_count >= 0),
  reservation_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (restaurant_id, usage_day)
);

INSERT OR IGNORE INTO restaurant_daily_order_usage (restaurant_id, usage_day, order_count)
SELECT restaurant_id, order_day, COUNT(*)
FROM orders
WHERE order_day IS NOT NULL
GROUP BY restaurant_id, order_day;

CREATE INDEX IF NOT EXISTS idx_daily_order_usage_day ON restaurant_daily_order_usage(usage_day, restaurant_id);
