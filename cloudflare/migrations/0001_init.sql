CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'platform_admin')),
  restaurant_id TEXT,
  session_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_single_platform_admin ON users(role)
  WHERE role = 'platform_admin';

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  monthly_price INTEGER NOT NULL CHECK (monthly_price >= 0),
  trial_days INTEGER NOT NULL DEFAULT 14 CHECK (trial_days >= 0 AND trial_days <= 365),
  max_products INTEGER NOT NULL DEFAULT 0 CHECK (max_products >= 0),
  daily_view_limit INTEGER NOT NULL DEFAULT 0 CHECK (daily_view_limit >= 0),
  currency TEXT NOT NULL DEFAULT 'BDT',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  logo_path TEXT NOT NULL DEFAULT '',
  fulfillment_mode TEXT NOT NULL DEFAULT 'pickup_delivery'
    CHECK (fulfillment_mode IN ('pickup_only', 'pickup_delivery')),
  prepayment_required INTEGER NOT NULL DEFAULT 0,
  payment_instructions TEXT NOT NULL DEFAULT '',
  payment_qr_path TEXT NOT NULL DEFAULT '',
  daily_view_limit INTEGER NOT NULL DEFAULT 0 CHECK (daily_view_limit >= 0),
  is_active INTEGER NOT NULL DEFAULT 1,
  subscription_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (subscription_status IN ('pending', 'active', 'expired', 'suspended')),
  plan_id TEXT REFERENCES plans(id),
  subscription_started_at TEXT,
  subscription_expires_at TEXT,
  subscription_requested_at TEXT,
  trial_started_at TEXT,
  subscription_note TEXT NOT NULL DEFAULT '',
  tax_rate REAL NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON restaurants(owner_user_id);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (restaurant_id, phone)
);

CREATE INDEX IF NOT EXISTS idx_customers_restaurant_phone ON customers(restaurant_id, phone);

CREATE TABLE IF NOT EXISTS customer_blocks (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (restaurant_id, customer_id)
);

CREATE TABLE IF NOT EXISTS menu_items (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK (price > 0),
  image_path TEXT NOT NULL DEFAULT '',
  is_available INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_menu_restaurant ON menu_items(restaurant_id, is_available);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_number INTEGER NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('store', 'pos')),
  customer_name TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  customer_id TEXT,
  delivery_address TEXT NOT NULL DEFAULT '',
  fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup', 'dine_in')),
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
  payment_method TEXT NOT NULL DEFAULT '',
  payment_reference TEXT NOT NULL DEFAULT '',
  payment_proof_path TEXT NOT NULL DEFAULT '',
  requires_prepayment INTEGER NOT NULL DEFAULT 0,
  order_day TEXT NOT NULL,
  daily_serial INTEGER NOT NULL CHECK (daily_serial >= 0),
  subtotal INTEGER NOT NULL,
  tax INTEGER NOT NULL,
  total INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (restaurant_id, order_number)
);

CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_restaurant_customer ON orders(restaurant_id, customer_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_daily_serial ON orders(restaurant_id, order_day, daily_serial);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id TEXT,
  item_name TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE IF NOT EXISTS subscription_events (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  admin_user_id TEXT NOT NULL REFERENCES users(id),
  action TEXT NOT NULL,
  plan_id TEXT REFERENCES plans(id),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS order_daily_sequences (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_day TEXT NOT NULL,
  last_serial INTEGER NOT NULL CHECK (last_serial >= 0),
  PRIMARY KEY (restaurant_id, order_day)
);

CREATE TABLE IF NOT EXISTS order_number_sequences (
  restaurant_id TEXT PRIMARY KEY REFERENCES restaurants(id) ON DELETE CASCADE,
  next_number INTEGER NOT NULL CHECK (next_number >= 1001)
);

CREATE TABLE IF NOT EXISTS store_daily_views (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  view_date TEXT NOT NULL,
  view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  PRIMARY KEY (restaurant_id, view_date)
);

CREATE INDEX IF NOT EXISTS idx_store_daily_views_date ON store_daily_views(view_date, restaurant_id);

CREATE TABLE IF NOT EXISTS store_live_visitors (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  visitor_id TEXT NOT NULL,
  last_seen_at INTEGER NOT NULL,
  PRIMARY KEY (restaurant_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS idx_store_live_visitors_seen ON store_live_visitors(last_seen_at);
