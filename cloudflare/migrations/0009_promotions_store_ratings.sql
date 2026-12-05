ALTER TABLE restaurants ADD COLUMN promotion_text TEXT NOT NULL DEFAULT '';
ALTER TABLE menu_items ADD COLUMN promotion_label TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS store_reviews (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL UNIQUE,
  service_rating INTEGER NOT NULL CHECK (service_rating BETWEEN 1 AND 5),
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  review_id TEXT NOT NULL REFERENCES store_reviews(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  created_at TEXT NOT NULL,
  UNIQUE (review_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_store_reviews_restaurant_created
  ON store_reviews(restaurant_id, created_at);
CREATE INDEX IF NOT EXISTS idx_product_reviews_restaurant_product
  ON product_reviews(restaurant_id, product_id, created_at);
