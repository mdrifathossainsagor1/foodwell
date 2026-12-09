ALTER TABLE global_customers ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE restaurant_staff ADD COLUMN email TEXT NOT NULL DEFAULT '';

CREATE UNIQUE INDEX idx_global_customers_email
  ON global_customers(email COLLATE NOCASE) WHERE email <> '';
CREATE UNIQUE INDEX idx_restaurant_staff_email
  ON restaurant_staff(email COLLATE NOCASE) WHERE email <> '';

CREATE TABLE customer_oauth_identities (
  provider TEXT NOT NULL,
  provider_user_id TEXT NOT NULL,
  customer_id TEXT NOT NULL REFERENCES global_customers(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (provider, provider_user_id),
  UNIQUE (provider, customer_id)
);

CREATE TABLE staff_oauth_identities (
  provider TEXT NOT NULL,
  provider_user_id TEXT NOT NULL,
  staff_id TEXT NOT NULL REFERENCES restaurant_staff(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (provider, provider_user_id),
  UNIQUE (provider, staff_id)
);
