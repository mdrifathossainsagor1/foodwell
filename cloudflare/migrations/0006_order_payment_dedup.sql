CREATE TABLE IF NOT EXISTS store_order_payment_transactions (
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  transaction_id TEXT NOT NULL COLLATE NOCASE,
  order_id TEXT NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (restaurant_id, transaction_id)
);

INSERT OR IGNORE INTO store_order_payment_transactions (restaurant_id,transaction_id,order_id,created_at)
SELECT restaurant_id,payment_reference,MIN(id),MIN(created_at)
FROM orders
WHERE requires_prepayment=1 AND payment_reference<>''
GROUP BY restaurant_id,payment_reference;
