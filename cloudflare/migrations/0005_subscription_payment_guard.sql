UPDATE subscription_payments
SET status = 'cancelled',
    review_note = 'Superseded duplicate pending request',
    reviewed_at = CURRENT_TIMESTAMP
WHERE status = 'pending'
  AND id <> (
    SELECT canonical.id
    FROM subscription_payments AS canonical
    WHERE canonical.restaurant_id = subscription_payments.restaurant_id
      AND canonical.status = 'pending'
    ORDER BY canonical.created_at ASC, canonical.id ASC
    LIMIT 1
  );

CREATE UNIQUE INDEX IF NOT EXISTS idx_subscription_payments_one_pending_per_store
  ON subscription_payments(restaurant_id) WHERE status = 'pending';
