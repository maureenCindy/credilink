-- Add allowed payment frequencies columns (idempotent)
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS allowed_payment_frequencies VARCHAR(200);
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS default_payment_frequency VARCHAR(20);
