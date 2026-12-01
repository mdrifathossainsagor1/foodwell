CREATE TABLE IF NOT EXISTS referral_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  referrer_name TEXT NOT NULL,
  referrer_contact TEXT NOT NULL DEFAULT '',
  monthly_commission INTEGER NOT NULL CHECK (monthly_commission >= 0),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS restaurant_referrals (
  restaurant_id TEXT PRIMARY KEY REFERENCES restaurants(id) ON DELETE CASCADE,
  referral_code_id TEXT NOT NULL REFERENCES referral_codes(id),
  commission_per_month INTEGER NOT NULL CHECK (commission_per_month >= 0),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referral_commissions (
  id TEXT PRIMARY KEY,
  subscription_event_id TEXT NOT NULL UNIQUE REFERENCES subscription_events(id),
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  referral_code_id TEXT NOT NULL REFERENCES referral_codes(id),
  months INTEGER NOT NULL CHECK (months > 0),
  commission_per_month INTEGER NOT NULL CHECK (commission_per_month >= 0),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'paid')),
  payout_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  paid_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_restaurant_referrals_code ON restaurant_referrals(referral_code_id);
CREATE INDEX IF NOT EXISTS idx_referral_commissions_code_status ON referral_commissions(referral_code_id, status);
CREATE INDEX IF NOT EXISTS idx_referral_commissions_restaurant ON referral_commissions(restaurant_id, created_at);
