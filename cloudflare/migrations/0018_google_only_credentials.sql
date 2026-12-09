UPDATE users SET password_hash='' WHERE role='owner';
UPDATE global_customers SET pin_hash='';
UPDATE customers SET pin_hash='';
UPDATE restaurant_staff SET pin_hash='';
