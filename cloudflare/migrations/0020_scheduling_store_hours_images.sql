ALTER TABLE orders ADD COLUMN scheduled_at TEXT;

ALTER TABLE restaurants ADD COLUMN scheduled_prepayment_required INTEGER NOT NULL DEFAULT 0;
ALTER TABLE restaurants ADD COLUMN is_store_open INTEGER NOT NULL DEFAULT 1;
ALTER TABLE restaurants ADD COLUMN opening_schedule TEXT NOT NULL DEFAULT '{}';
