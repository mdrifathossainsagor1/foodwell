ALTER TABLE menu_items ADD COLUMN stock_quantity INTEGER
  CHECK (stock_quantity IS NULL OR stock_quantity >= 0);

ALTER TABLE order_items ADD COLUMN stock_deducted INTEGER NOT NULL DEFAULT 0
  CHECK (stock_deducted IN (0, 1));
