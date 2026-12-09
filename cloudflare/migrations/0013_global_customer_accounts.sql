CREATE TABLE global_customers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE customers_migration_new (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  global_customer_id TEXT REFERENCES global_customers(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT INTO customers_migration_new (id,restaurant_id,full_name,phone,pin_hash,created_at)
SELECT id,restaurant_id,full_name,phone,pin_hash,created_at FROM customers;

CREATE TABLE customer_blocks_migration_backup AS SELECT * FROM customer_blocks;
CREATE TABLE store_reviews_migration_backup AS SELECT * FROM store_reviews;
CREATE TABLE product_reviews_migration_backup AS SELECT * FROM product_reviews;

DROP TABLE product_reviews;
DROP TABLE store_reviews;
DROP TABLE customer_blocks;
DROP TABLE customers;
ALTER TABLE customers_migration_new RENAME TO customers;

CREATE UNIQUE INDEX idx_customers_legacy_restaurant_phone
  ON customers(restaurant_id,phone) WHERE global_customer_id IS NULL;
CREATE UNIQUE INDEX idx_customers_global_restaurant
  ON customers(restaurant_id,global_customer_id) WHERE global_customer_id IS NOT NULL;
CREATE INDEX idx_customers_restaurant_phone ON customers(restaurant_id,phone);

CREATE TABLE customer_blocks (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (restaurant_id, customer_id)
);
INSERT INTO customer_blocks SELECT * FROM customer_blocks_migration_backup;

CREATE TABLE store_reviews (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE,
  service_rating INTEGER NOT NULL CHECK (service_rating BETWEEN 1 AND 5),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
INSERT INTO store_reviews SELECT * FROM store_reviews_migration_backup;

CREATE TABLE product_reviews (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  review_id TEXT NOT NULL REFERENCES store_reviews(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TEXT NOT NULL,
  UNIQUE (review_id, product_id)
);
INSERT INTO product_reviews SELECT * FROM product_reviews_migration_backup;

DROP TABLE product_reviews_migration_backup;
DROP TABLE store_reviews_migration_backup;
DROP TABLE customer_blocks_migration_backup;

CREATE INDEX idx_store_reviews_restaurant_created ON store_reviews(restaurant_id,created_at);
CREATE INDEX idx_product_reviews_restaurant_product ON product_reviews(restaurant_id,product_id,created_at);
