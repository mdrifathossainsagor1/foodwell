DELETE FROM referral_commissions;
DELETE FROM subscription_payments;
DELETE FROM subscription_events;
DELETE FROM restaurants;
DELETE FROM users WHERE role = 'owner';
DELETE FROM global_customers;
DELETE FROM referral_codes;
DELETE FROM request_rate_limits;
