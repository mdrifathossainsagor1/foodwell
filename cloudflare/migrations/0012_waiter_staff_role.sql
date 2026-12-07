ALTER TABLE restaurant_staff RENAME TO restaurant_staff_legacy;

CREATE TABLE restaurant_staff (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  branch_id TEXT NOT NULL REFERENCES restaurant_branches(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  pin_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager', 'cashier', 'kitchen', 'waiter')),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (restaurant_id, phone)
);

INSERT INTO restaurant_staff
  (id,restaurant_id,branch_id,full_name,phone,pin_hash,role,is_active,created_at,updated_at)
SELECT id,restaurant_id,branch_id,full_name,phone,pin_hash,role,is_active,created_at,updated_at
FROM restaurant_staff_legacy;

DROP TABLE restaurant_staff_legacy;
