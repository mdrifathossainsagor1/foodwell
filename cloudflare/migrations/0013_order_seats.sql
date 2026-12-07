ALTER TABLE restaurants ADD COLUMN max_seats_per_order INTEGER NOT NULL DEFAULT 1
  CHECK (max_seats_per_order BETWEEN 1 AND 100);

CREATE TABLE order_seats (
  order_id TEXT NOT NULL,
  table_id TEXT NOT NULL,
  seat_number INTEGER NOT NULL CHECK (seat_number BETWEEN 1 AND 100),
  is_reserved INTEGER NOT NULL DEFAULT 1 CHECK (is_reserved IN (0,1)),
  created_at TEXT NOT NULL,
  PRIMARY KEY (order_id, seat_number),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (table_id) REFERENCES dining_tables(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX idx_order_seats_active_table_seat
  ON order_seats(table_id, seat_number) WHERE is_reserved=1;
CREATE INDEX idx_order_seats_order ON order_seats(order_id);

UPDATE orders
SET order_day = CAST(daily_serial AS TEXT),
    daily_serial = CAST(order_day AS INTEGER)
WHERE typeof(daily_serial) = 'text'
  AND daily_serial GLOB '????-??-??'
  AND order_day NOT GLOB '*[^0-9]*';
