ALTER TABLE restaurants
  ADD COLUMN preparation_time_minutes INTEGER NOT NULL DEFAULT 20
  CHECK (preparation_time_minutes BETWEEN 5 AND 240);

ALTER TABLE orders
  ADD COLUMN preparation_time_minutes INTEGER NOT NULL DEFAULT 20
  CHECK (preparation_time_minutes BETWEEN 5 AND 240);

ALTER TABLE orders
  ADD COLUMN estimated_ready_at TEXT NOT NULL DEFAULT '';
