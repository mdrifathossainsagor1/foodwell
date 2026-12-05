ALTER TABLE plans ADD COLUMN monthly_order_limit INTEGER NOT NULL DEFAULT 0
  CHECK (monthly_order_limit >= 0);

ALTER TABLE subscription_payments ADD COLUMN paid_months INTEGER NOT NULL DEFAULT 0
  CHECK (paid_months >= 0);

ALTER TABLE orders ADD COLUMN branch_id TEXT;
ALTER TABLE orders ADD COLUMN table_id TEXT;

CREATE TABLE IF NOT EXISTS restaurant_branches (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (restaurant_id, code)
);

CREATE TABLE IF NOT EXISTS dining_tables (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES restaurant_branches(id) ON DELETE CASCADE,
  table_number TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  capacity INTEGER NOT NULL DEFAULT 2 CHECK (capacity BETWEEN 1 AND 100),
  qr_token TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (branch_id, table_number)
);

CREATE TABLE IF NOT EXISTS restaurant_staff (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES restaurant_branches(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager', 'cashier', 'kitchen')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (restaurant_id, phone)
);

CREATE TABLE IF NOT EXISTS restaurant_monthly_order_usage (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  usage_month TEXT NOT NULL,
  order_count INTEGER NOT NULL DEFAULT 0 CHECK (order_count >= 0),
  reservation_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (restaurant_id, usage_month)
);

UPDATE plans SET trial_days = 0, daily_view_limit = 0;
UPDATE subscription_payments SET paid_months = CASE WHEN months = 12 THEN 10 ELSE months END;

INSERT OR IGNORE INTO plans
  (id,name,description,monthly_price,trial_days,max_products,daily_view_limit,monthly_order_limit,created_at)
VALUES
  ('free','Free','Free starter plan with up to 100 orders per calendar month.',0,0,25,0,100,CURRENT_TIMESTAMP);

INSERT OR IGNORE INTO restaurant_branches
  (id,restaurant_id,name,code,is_primary,is_active,created_at)
SELECT lower(hex(randomblob(16))),id,'Main branch','main',1,1,CURRENT_TIMESTAMP FROM restaurants;

UPDATE restaurants SET plan_id='free',subscription_status='active',is_active=1
WHERE plan_id IS NULL AND subscription_status='pending';

UPDATE orders SET branch_id=(
  SELECT id FROM restaurant_branches b WHERE b.restaurant_id=orders.restaurant_id AND b.is_primary=1
) WHERE branch_id IS NULL;

INSERT INTO restaurant_monthly_order_usage (restaurant_id,usage_month,order_count)
SELECT restaurant_id,substr(order_day,1,7),COUNT(*) FROM orders
WHERE order_day IS NOT NULL GROUP BY restaurant_id,substr(order_day,1,7)
ON CONFLICT (restaurant_id,usage_month) DO UPDATE
SET order_count=MAX(order_count,excluded.order_count);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant_branch ON orders(restaurant_id,branch_id,created_at);
CREATE INDEX IF NOT EXISTS idx_tables_branch_active ON dining_tables(branch_id,is_active);
CREATE INDEX IF NOT EXISTS idx_staff_branch_active ON restaurant_staff(branch_id,is_active);
CREATE INDEX IF NOT EXISTS idx_monthly_order_usage_month ON restaurant_monthly_order_usage(usage_month,restaurant_id);
