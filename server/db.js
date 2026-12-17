import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const databasePath = path.resolve(process.env.POS_DB_PATH || 'server/data/restaurant-pos.sqlite')
fs.mkdirSync(path.dirname(databasePath), { recursive: true })

export const db = new Database(databasePath)
db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('owner', 'platform_admin')),
    restaurant_id TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customer_oauth_identities (
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (provider, provider_user_id),
    UNIQUE (provider, customer_id),
    FOREIGN KEY (customer_id) REFERENCES global_customers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS staff_oauth_identities (
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    staff_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (provider, provider_user_id),
    UNIQUE (provider, staff_id),
    FOREIGN KEY (staff_id) REFERENCES restaurant_staff(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS oauth_identities (
    provider TEXT NOT NULL,
    provider_user_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (provider, provider_user_id),
    UNIQUE (provider, user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    monthly_price INTEGER NOT NULL CHECK (monthly_price >= 0),
    trial_days INTEGER NOT NULL DEFAULT 14 CHECK (trial_days >= 0),
    max_products INTEGER NOT NULL DEFAULT 0 CHECK (max_products >= 0),
    max_branches INTEGER NOT NULL DEFAULT 0 CHECK (max_branches >= 0),
    max_staff INTEGER NOT NULL DEFAULT 0 CHECK (max_staff >= 0),
    daily_view_limit INTEGER NOT NULL DEFAULT 0 CHECK (daily_view_limit >= 0),
    monthly_order_limit INTEGER NOT NULL DEFAULT 0 CHECK (monthly_order_limit >= 0),
    daily_order_limit INTEGER NOT NULL DEFAULT 0 CHECK (daily_order_limit >= 0),
    currency TEXT NOT NULL DEFAULT 'BDT',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS restaurants (
    id TEXT PRIMARY KEY,
    owner_user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
    phone TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    logo_path TEXT NOT NULL DEFAULT '',
    fulfillment_mode TEXT NOT NULL DEFAULT 'pickup_delivery'
      CHECK (fulfillment_mode IN ('pickup_only', 'pickup_delivery')),
    preparation_time_minutes INTEGER NOT NULL DEFAULT 20
      CHECK (preparation_time_minutes BETWEEN 5 AND 240),
    prepayment_required INTEGER NOT NULL DEFAULT 0,
    scheduled_orders_enabled INTEGER NOT NULL DEFAULT 1,
    scheduled_prepayment_required INTEGER NOT NULL DEFAULT 0,
    is_store_open INTEGER NOT NULL DEFAULT 1,
    opening_schedule TEXT NOT NULL DEFAULT '{}',
    scheduled_prepayment_required INTEGER NOT NULL DEFAULT 0,
    is_store_open INTEGER NOT NULL DEFAULT 1,
    opening_schedule TEXT NOT NULL DEFAULT '{}',
    payment_instructions TEXT NOT NULL DEFAULT '',
    payment_qr_path TEXT NOT NULL DEFAULT '',
    daily_view_limit INTEGER NOT NULL DEFAULT 0 CHECK (daily_view_limit >= 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    subscription_status TEXT NOT NULL DEFAULT 'pending'
      CHECK (subscription_status IN ('pending', 'active', 'expired', 'suspended')),
    plan_id TEXT,
    subscription_started_at TEXT,
    subscription_expires_at TEXT,
    subscription_requested_at TEXT,
    trial_started_at TEXT,
    subscription_note TEXT NOT NULL DEFAULT '',
    tax_rate REAL NOT NULL DEFAULT 0 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    created_at TEXT NOT NULL,
    FOREIGN KEY (owner_user_id) REFERENCES users(id),
    FOREIGN KEY (plan_id) REFERENCES plans(id)
  );

  CREATE TABLE IF NOT EXISTS global_customers (
    id TEXT PRIMARY KEY,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL UNIQUE,
    pin_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS customers (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    global_customer_id TEXT,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (global_customer_id) REFERENCES global_customers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS customer_blocks (
    restaurant_id TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (restaurant_id, customer_id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS restaurant_branches (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    is_primary INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE (restaurant_id, code),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS dining_tables (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    branch_id TEXT NOT NULL,
    table_number TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    capacity INTEGER NOT NULL DEFAULT 2 CHECK (capacity BETWEEN 1 AND 100),
    qr_token TEXT NOT NULL UNIQUE,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    UNIQUE (branch_id, table_number),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (branch_id) REFERENCES restaurant_branches(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS restaurant_staff (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    branch_id TEXT NOT NULL,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('manager', 'cashier', 'kitchen', 'waiter')),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (restaurant_id, phone),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (branch_id) REFERENCES restaurant_branches(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price INTEGER NOT NULL CHECK (price > 0),
    image_path TEXT NOT NULL DEFAULT '',
    is_available INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    order_number INTEGER NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('store', 'pos')),
    customer_name TEXT NOT NULL DEFAULT '',
    customer_phone TEXT NOT NULL DEFAULT '',
    customer_id TEXT,
    branch_id TEXT,
    table_id TEXT,
    delivery_address TEXT NOT NULL DEFAULT '',
    fulfillment_type TEXT NOT NULL CHECK (fulfillment_type IN ('delivery', 'pickup', 'dine_in')),
    notes TEXT NOT NULL DEFAULT '',
    preparation_time_minutes INTEGER NOT NULL DEFAULT 20
      CHECK (preparation_time_minutes BETWEEN 5 AND 240),
    estimated_ready_at TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
    payment_status TEXT NOT NULL DEFAULT 'unpaid'
      CHECK (payment_status IN ('unpaid', 'paid', 'refunded')),
    payment_method TEXT NOT NULL DEFAULT '',
    payment_reference TEXT NOT NULL DEFAULT '',
    payment_proof_path TEXT NOT NULL DEFAULT '',
    payment_sender_number TEXT NOT NULL DEFAULT '',
    payment_receiver_number TEXT NOT NULL DEFAULT '',
    requires_prepayment INTEGER NOT NULL DEFAULT 0,
    scheduled_at TEXT,
    order_day TEXT,
    daily_serial INTEGER,
    subtotal INTEGER NOT NULL,
    tax INTEGER NOT NULL,
    total INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (restaurant_id, order_number),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS store_order_payment_transactions (
    restaurant_id TEXT NOT NULL,
    transaction_id TEXT NOT NULL COLLATE NOCASE,
    order_id TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (restaurant_id, transaction_id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    menu_item_id TEXT,
    item_name TEXT NOT NULL,
    unit_price INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS subscription_events (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    admin_user_id TEXT NOT NULL,
    action TEXT NOT NULL,
    plan_id TEXT,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (admin_user_id) REFERENCES users(id),
    FOREIGN KEY (plan_id) REFERENCES plans(id)
  );

  CREATE TABLE IF NOT EXISTS referral_codes (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    referrer_name TEXT NOT NULL,
    referrer_contact TEXT NOT NULL DEFAULT '',
    monthly_commission INTEGER NOT NULL CHECK (monthly_commission >= 0),
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS restaurant_referrals (
    restaurant_id TEXT PRIMARY KEY,
    referral_code_id TEXT NOT NULL,
    commission_per_month INTEGER NOT NULL CHECK (commission_per_month >= 0),
    created_at TEXT NOT NULL,
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (referral_code_id) REFERENCES referral_codes(id)
  );

  CREATE TABLE IF NOT EXISTS referral_commissions (
    id TEXT PRIMARY KEY,
    subscription_event_id TEXT NOT NULL UNIQUE,
    restaurant_id TEXT NOT NULL,
    referral_code_id TEXT NOT NULL,
    months INTEGER NOT NULL CHECK (months > 0),
    commission_per_month INTEGER NOT NULL CHECK (commission_per_month >= 0),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid')),
    payout_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    paid_at TEXT,
    FOREIGN KEY (subscription_event_id) REFERENCES subscription_events(id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (referral_code_id) REFERENCES referral_codes(id)
  );

  CREATE TABLE IF NOT EXISTS mfs_providers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    platform_receive_number TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS restaurant_payment_accounts (
    restaurant_id TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    receive_number TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (restaurant_id, provider_id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (provider_id) REFERENCES mfs_providers(id)
  );

  CREATE TABLE IF NOT EXISTS subscription_payments (
    id TEXT PRIMARY KEY,
    restaurant_id TEXT NOT NULL,
    plan_id TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    provider_name TEXT NOT NULL,
    receiver_number TEXT NOT NULL,
    sender_number TEXT NOT NULL,
    transaction_id TEXT NOT NULL COLLATE NOCASE,
    months INTEGER NOT NULL CHECK (months IN (1, 3, 6, 12)),
    amount INTEGER NOT NULL CHECK (amount >= 0),
    paid_months INTEGER NOT NULL DEFAULT 0 CHECK (paid_months >= 0),
    owner_note TEXT NOT NULL DEFAULT '',
    review_note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled')),
    subscription_event_id TEXT UNIQUE,
    created_at TEXT NOT NULL,
    reviewed_at TEXT,
    reviewed_by TEXT,
    UNIQUE (provider_id, transaction_id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
    FOREIGN KEY (plan_id) REFERENCES plans(id),
    FOREIGN KEY (provider_id) REFERENCES mfs_providers(id),
    FOREIGN KEY (subscription_event_id) REFERENCES subscription_events(id),
    FOREIGN KEY (reviewed_by) REFERENCES users(id)
  );

  CREATE INDEX IF NOT EXISTS idx_restaurant_referrals_code ON restaurant_referrals(referral_code_id);
  CREATE INDEX IF NOT EXISTS idx_referral_commissions_code_status ON referral_commissions(referral_code_id, status);
  CREATE INDEX IF NOT EXISTS idx_referral_commissions_restaurant ON referral_commissions(restaurant_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_restaurant_payment_accounts_provider ON restaurant_payment_accounts(provider_id, is_active);
  CREATE INDEX IF NOT EXISTS idx_subscription_payments_status_created ON subscription_payments(status, created_at);
  CREATE INDEX IF NOT EXISTS idx_subscription_payments_restaurant ON subscription_payments(restaurant_id, created_at);

  CREATE TABLE IF NOT EXISTS order_daily_sequences (
    restaurant_id TEXT NOT NULL,
    order_day TEXT NOT NULL,
    last_serial INTEGER NOT NULL CHECK (last_serial >= 0),
    PRIMARY KEY (restaurant_id, order_day),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS store_daily_views (
    restaurant_id TEXT NOT NULL,
    view_date TEXT NOT NULL,
    view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
    PRIMARY KEY (restaurant_id, view_date),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS store_live_visitors (
    restaurant_id TEXT NOT NULL,
    visitor_id TEXT NOT NULL,
    last_seen_at INTEGER NOT NULL,
    PRIMARY KEY (restaurant_id, visitor_id),
    FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL,
    data TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_notifications (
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

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    endpoint TEXT PRIMARY KEY,
    recipient_type TEXT NOT NULL CHECK (recipient_type IN ('user', 'staff', 'customer')),
    recipient_id TEXT NOT NULL,
    subscription_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_restaurants_owner ON restaurants(owner_user_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_single_platform_admin ON users(role)
    WHERE role = 'platform_admin';
  CREATE INDEX IF NOT EXISTS idx_menu_restaurant ON menu_items(restaurant_id, is_available);
  CREATE INDEX IF NOT EXISTS idx_orders_restaurant ON orders(restaurant_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
  CREATE INDEX IF NOT EXISTS idx_customers_restaurant_phone ON customers(restaurant_id, phone);
  CREATE INDEX IF NOT EXISTS idx_sessions_expiry ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_store_live_visitors_seen ON store_live_visitors(last_seen_at);
  CREATE INDEX IF NOT EXISTS idx_app_notifications_recipient ON app_notifications(recipient_type, recipient_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_push_subscriptions_recipient ON push_subscriptions(recipient_type, recipient_id);
`)

db.prepare(`UPDATE subscription_payments
  SET status='cancelled',review_note='Superseded duplicate pending request',reviewed_at=CURRENT_TIMESTAMP
  WHERE status='pending' AND id<>(SELECT canonical.id FROM subscription_payments canonical
    WHERE canonical.restaurant_id=subscription_payments.restaurant_id AND canonical.status='pending'
    ORDER BY canonical.created_at ASC,canonical.id ASC LIMIT 1)`).run()
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_payments_one_pending_per_store
  ON subscription_payments(restaurant_id) WHERE status='pending'`)

function addColumnIfMissing(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all()
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    return true
  }
  return false
}

addColumnIfMissing('global_customers', 'email', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurant_staff', 'email', "TEXT NOT NULL DEFAULT ''")
db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_global_customers_email
    ON global_customers(email COLLATE NOCASE) WHERE email <> '';
  CREATE UNIQUE INDEX IF NOT EXISTS idx_restaurant_staff_email
    ON restaurant_staff(email COLLATE NOCASE) WHERE email <> '';
`)

addColumnIfMissing('restaurants', 'fulfillment_mode', "TEXT NOT NULL DEFAULT 'pickup_delivery'")
addColumnIfMissing('restaurants', 'preparation_time_minutes', 'INTEGER NOT NULL DEFAULT 20 CHECK (preparation_time_minutes BETWEEN 5 AND 240)')
addColumnIfMissing('restaurants', 'daily_view_limit', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('restaurants', 'prepayment_required', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('restaurants', 'scheduled_orders_enabled', 'INTEGER NOT NULL DEFAULT 1')
addColumnIfMissing('restaurants', 'scheduled_prepayment_required', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('restaurants', 'is_store_open', 'INTEGER NOT NULL DEFAULT 1')
addColumnIfMissing('restaurants', 'opening_schedule', "TEXT NOT NULL DEFAULT '{}'")
addColumnIfMissing('restaurants', 'payment_instructions', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'payment_qr_path', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'max_seats_per_order', 'INTEGER NOT NULL DEFAULT 1 CHECK (max_seats_per_order BETWEEN 1 AND 100)')
addColumnIfMissing('restaurants', 'promotion_text', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'trial_started_at', 'TEXT')
addColumnIfMissing('restaurants', 'division', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'district', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'area', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'detail_location', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('restaurants', 'latitude', 'REAL')
addColumnIfMissing('restaurants', 'longitude', 'REAL')
addColumnIfMissing('plans', 'max_products', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('plans', 'max_branches', 'INTEGER NOT NULL DEFAULT 0 CHECK (max_branches >= 0)')
addColumnIfMissing('plans', 'max_staff', 'INTEGER NOT NULL DEFAULT 0 CHECK (max_staff >= 0)')
addColumnIfMissing('plans', 'daily_view_limit', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('plans', 'monthly_order_limit', 'INTEGER NOT NULL DEFAULT 0')
const addedDailyOrderLimit = addColumnIfMissing('plans', 'daily_order_limit', 'INTEGER NOT NULL DEFAULT 0 CHECK (daily_order_limit >= 0)')
if (addedDailyOrderLimit) db.exec('UPDATE plans SET daily_order_limit = monthly_order_limit')
addColumnIfMissing('plans', 'trial_days', 'INTEGER NOT NULL DEFAULT 14')
addColumnIfMissing('subscription_payments', 'paid_months', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('orders', 'order_day', 'TEXT')
addColumnIfMissing('orders', 'daily_serial', 'INTEGER')
addColumnIfMissing('orders', 'customer_id', 'TEXT')
addColumnIfMissing('orders', 'branch_id', 'TEXT')
addColumnIfMissing('orders', 'table_id', 'TEXT')
addColumnIfMissing('orders', 'payment_reference', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('orders', 'payment_sender_number', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('orders', 'payment_receiver_number', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('orders', 'preparation_time_minutes', 'INTEGER NOT NULL DEFAULT 20 CHECK (preparation_time_minutes BETWEEN 5 AND 240)')
addColumnIfMissing('orders', 'estimated_ready_at', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('orders', 'payment_proof_path', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('orders', 'requires_prepayment', 'INTEGER NOT NULL DEFAULT 0')
addColumnIfMissing('orders', 'scheduled_at', 'TEXT')
db.exec(`CREATE TABLE IF NOT EXISTS order_seats (
  order_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  seat_number INTEGER NOT NULL CHECK (seat_number BETWEEN 1 AND 100),
  is_reserved INTEGER NOT NULL DEFAULT 1 CHECK (is_reserved IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY (order_id, seat_number),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (table_id) REFERENCES dining_tables(id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_order_seats_active_table_seat
  ON order_seats(table_id, seat_number) WHERE is_reserved=1;
CREATE INDEX IF NOT EXISTS idx_order_seats_order ON order_seats(order_id);`)
addColumnIfMissing('menu_items', 'promotion_label', "TEXT NOT NULL DEFAULT ''")
addColumnIfMissing('menu_items', 'stock_quantity', 'INTEGER CHECK (stock_quantity IS NULL OR stock_quantity >= 0)')
addColumnIfMissing('order_items', 'stock_deducted', 'INTEGER NOT NULL DEFAULT 0 CHECK (stock_deducted IN (0,1))')
db.exec(`CREATE TABLE IF NOT EXISTS restaurant_menu_categories (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  name TEXT NOT NULL COLLATE NOCASE,
  created_at TEXT NOT NULL,
  UNIQUE (restaurant_id,name),
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
);
INSERT OR IGNORE INTO restaurant_menu_categories (id,restaurant_id,name,created_at)
  SELECT lower(hex(randomblob(16))),restaurant_id,category,CURRENT_TIMESTAMP FROM menu_items GROUP BY restaurant_id,category;
CREATE TABLE IF NOT EXISTS tutorial_articles (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`)
const staffTableSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='restaurant_staff'").get()?.sql || ''
if (!staffTableSchema.includes("'waiter'")) {
  db.transaction(() => {
    db.exec(`ALTER TABLE restaurant_staff RENAME TO restaurant_staff_legacy;
      CREATE TABLE restaurant_staff (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL,
        branch_id TEXT NOT NULL,
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('manager', 'cashier', 'kitchen', 'waiter')),
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (restaurant_id, phone),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
        FOREIGN KEY (branch_id) REFERENCES restaurant_branches(id) ON DELETE CASCADE
      );
      INSERT INTO restaurant_staff
        (id,restaurant_id,branch_id,full_name,phone,pin_hash,role,is_active,created_at,updated_at)
      SELECT id,restaurant_id,branch_id,full_name,phone,pin_hash,role,is_active,created_at,updated_at
      FROM restaurant_staff_legacy;
      DROP TABLE restaurant_staff_legacy;`)
  })()
}
db.exec(`CREATE TABLE IF NOT EXISTS store_reviews (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  order_id TEXT NOT NULL UNIQUE,
  service_rating INTEGER NOT NULL CHECK (service_rating BETWEEN 1 AND 5),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
  FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL,
  review_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TEXT NOT NULL,
  UNIQUE (review_id, product_id),
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
  FOREIGN KEY (review_id) REFERENCES store_reviews(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_store_reviews_restaurant_created ON store_reviews(restaurant_id,created_at);
CREATE INDEX IF NOT EXISTS idx_product_reviews_restaurant_product ON product_reviews(restaurant_id,product_id,created_at);`)
const customerColumns = db.prepare('PRAGMA table_info(customers)').all()
const customerIndexes = db.prepare('PRAGMA index_list(customers)').all()
const needsGlobalCustomerProfiles = !customerColumns.some((column) => column.name === 'global_customer_id')
  || customerIndexes.some((index) => index.unique && index.origin === 'u')
if (needsGlobalCustomerProfiles) {
  db.transaction(() => {
    db.exec(`
      CREATE TABLE customer_blocks_migration_backup AS SELECT * FROM customer_blocks;
      CREATE TABLE store_reviews_migration_backup AS SELECT * FROM store_reviews;
      CREATE TABLE product_reviews_migration_backup AS SELECT * FROM product_reviews;
      CREATE TABLE customers_migration_new (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL,
        global_customer_id TEXT,
        full_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        pin_hash TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
        FOREIGN KEY (global_customer_id) REFERENCES global_customers(id) ON DELETE CASCADE
      );
      INSERT INTO customers_migration_new (id,restaurant_id,full_name,phone,pin_hash,created_at)
        SELECT id,restaurant_id,full_name,phone,pin_hash,created_at FROM customers;
      DROP TABLE product_reviews;
      DROP TABLE store_reviews;
      DROP TABLE customer_blocks;
      DROP TABLE customers;
      ALTER TABLE customers_migration_new RENAME TO customers;
      CREATE TABLE customer_blocks (
        restaurant_id TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (restaurant_id, customer_id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );
      INSERT INTO customer_blocks SELECT * FROM customer_blocks_migration_backup;
      CREATE TABLE store_reviews (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL,
        customer_id TEXT NOT NULL,
        order_id TEXT NOT NULL UNIQUE,
        service_rating INTEGER NOT NULL CHECK (service_rating BETWEEN 1 AND 5),
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
      );
      INSERT INTO store_reviews SELECT * FROM store_reviews_migration_backup;
      CREATE TABLE product_reviews (
        id TEXT PRIMARY KEY,
        restaurant_id TEXT NOT NULL,
        review_id TEXT NOT NULL,
        product_id TEXT NOT NULL,
        product_name TEXT NOT NULL,
        rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
        created_at TEXT NOT NULL,
        UNIQUE (review_id, product_id),
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
        FOREIGN KEY (review_id) REFERENCES store_reviews(id) ON DELETE CASCADE
      );
      INSERT INTO product_reviews SELECT * FROM product_reviews_migration_backup;
      DROP TABLE product_reviews_migration_backup;
      DROP TABLE store_reviews_migration_backup;
      DROP TABLE customer_blocks_migration_backup;
      CREATE INDEX idx_store_reviews_restaurant_created ON store_reviews(restaurant_id,created_at);
      CREATE INDEX idx_product_reviews_restaurant_product ON product_reviews(restaurant_id,product_id,created_at);
    `)
  })()
}
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_legacy_restaurant_phone
  ON customers(restaurant_id,phone) WHERE global_customer_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_global_restaurant
  ON customers(restaurant_id,global_customer_id) WHERE global_customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_customers_restaurant_phone ON customers(restaurant_id,phone);`)
db.prepare(`INSERT OR IGNORE INTO store_order_payment_transactions (restaurant_id,transaction_id,order_id,created_at)
  SELECT restaurant_id,payment_reference,MIN(id),MIN(created_at)
  FROM orders WHERE requires_prepayment=1 AND payment_reference<>''
  GROUP BY restaurant_id,payment_reference`).run()
db.exec('CREATE INDEX IF NOT EXISTS idx_orders_restaurant_customer ON orders(restaurant_id, customer_id, created_at)')

const migrationTime = new Date().toISOString()
db.prepare(`INSERT OR IGNORE INTO plans
  (id,name,description,monthly_price,trial_days,max_products,daily_view_limit,monthly_order_limit,daily_order_limit,created_at)
  VALUES ('free','Free','Free starter plan with up to 100 orders per day.',0,0,25,0,100,100,?)`)
  .run(migrationTime)
db.prepare('UPDATE plans SET trial_days = 0, daily_view_limit = 0').run()
db.prepare(`UPDATE subscription_payments
  SET paid_months = CASE WHEN months = 12 THEN 10 ELSE months END WHERE paid_months = 0`).run()
db.exec(`CREATE TABLE IF NOT EXISTS restaurant_monthly_order_usage (
  restaurant_id TEXT NOT NULL,
  usage_month TEXT NOT NULL,
  order_count INTEGER NOT NULL DEFAULT 0 CHECK (order_count >= 0),
  reservation_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (restaurant_id, usage_month),
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
)`)
db.exec(`CREATE TABLE IF NOT EXISTS restaurant_daily_order_usage (
  restaurant_id TEXT NOT NULL,
  usage_day TEXT NOT NULL,
  order_count INTEGER NOT NULL DEFAULT 0 CHECK (order_count >= 0),
  reservation_id TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (restaurant_id, usage_day),
  FOREIGN KEY (restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
)`)
db.exec(`INSERT OR IGNORE INTO restaurant_daily_order_usage (restaurant_id, usage_day, order_count)
  SELECT restaurant_id, order_day, COUNT(*) FROM orders
  WHERE order_day IS NOT NULL GROUP BY restaurant_id, order_day`)
db.exec('CREATE INDEX IF NOT EXISTS idx_daily_order_usage_day ON restaurant_daily_order_usage(usage_day, restaurant_id)')
db.exec(`CREATE INDEX IF NOT EXISTS idx_orders_restaurant_branch ON orders(restaurant_id, branch_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_tables_branch_active ON dining_tables(branch_id, is_active);
  CREATE INDEX IF NOT EXISTS idx_staff_branch_active ON restaurant_staff(branch_id, is_active);
  CREATE INDEX IF NOT EXISTS idx_monthly_order_usage_month ON restaurant_monthly_order_usage(usage_month, restaurant_id);`)

const createPrimaryBranch = db.prepare(`INSERT OR IGNORE INTO restaurant_branches
  (id,restaurant_id,name,code,is_primary,is_active,created_at)
  VALUES (lower(hex(randomblob(16))),?,'Main branch','main',1,1,?)`)
for (const restaurant of db.prepare('SELECT id,plan_id FROM restaurants').all()) {
  createPrimaryBranch.run(restaurant.id, migrationTime)
  if (!restaurant.plan_id) {
    db.prepare("UPDATE restaurants SET plan_id='free',subscription_status='active',is_active=1 WHERE id=? AND subscription_status='pending'")
      .run(restaurant.id)
  }
}
db.prepare(`UPDATE orders SET branch_id=(SELECT id FROM restaurant_branches b
  WHERE b.restaurant_id=orders.restaurant_id AND b.is_primary=1) WHERE branch_id IS NULL`).run()

const existingOrders = db.prepare(`
  SELECT id, restaurant_id, created_at, order_day, daily_serial
  FROM orders
  ORDER BY restaurant_id, created_at, order_number
`).all()
if (existingOrders.some((order) => !order.order_day || order.daily_serial === null)) {
  const dayForTimestamp = db.prepare("SELECT date(?, '+6 hours') AS order_day")
  const updateOrder = db.prepare('UPDATE orders SET order_day = ?, daily_serial = ? WHERE id = ?')
  const saveSequence = db.prepare(`
    INSERT INTO order_daily_sequences (restaurant_id, order_day, last_serial)
    VALUES (?, ?, ?)
    ON CONFLICT (restaurant_id, order_day)
    DO UPDATE SET last_serial = MAX(order_daily_sequences.last_serial, excluded.last_serial)
  `)
  const initializeOrderSerials = db.transaction(() => {
    const counters = new Map()
    for (const order of existingOrders) {
      const orderDay = order.order_day || dayForTimestamp.get(order.created_at).order_day
      const key = `${order.restaurant_id}\u0000${orderDay}`
      const dailySerial = order.daily_serial === null
        ? (counters.get(key) ?? -1) + 1
        : order.daily_serial
      if (!order.order_day || order.daily_serial === null) updateOrder.run(orderDay, dailySerial, order.id)
      counters.set(key, Math.max(counters.get(key) ?? -1, dailySerial))
    }
    for (const [key, lastSerial] of counters) {
      const separator = key.indexOf('\u0000')
      saveSequence.run(key.slice(0, separator), key.slice(separator + 1), lastSerial)
    }
  })
  initializeOrderSerials()
}
db.prepare(`INSERT INTO restaurant_monthly_order_usage (restaurant_id,usage_month,order_count)
  SELECT restaurant_id,substr(order_day,1,7),COUNT(*) FROM orders WHERE order_day IS NOT NULL
  GROUP BY restaurant_id,substr(order_day,1,7)
  ON CONFLICT (restaurant_id,usage_month)
  DO UPDATE SET order_count=MAX(order_count,excluded.order_count)`).run()

db.exec(`
  CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_daily_serial
    ON orders(restaurant_id, order_day, daily_serial)
    WHERE order_day IS NOT NULL AND daily_serial IS NOT NULL;
  CREATE INDEX IF NOT EXISTS idx_store_daily_views_date ON store_daily_views(view_date, restaurant_id);
  UPDATE users SET password_hash='' WHERE role='owner';
  UPDATE global_customers SET pin_hash='';
  UPDATE customers SET pin_hash='';
  UPDATE restaurant_staff SET pin_hash='';
`)

export function closeDatabase() {
  db.close()
}
