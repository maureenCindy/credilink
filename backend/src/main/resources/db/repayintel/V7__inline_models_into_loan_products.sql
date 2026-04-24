-- Inline interest model and repayment model fields directly into loan_products

-- Interest model fields
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS interest_method VARCHAR(20);
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS compounding_frequency VARCHAR(20);
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS rate_type VARCHAR(20) DEFAULT 'FIXED';
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS rate_frequency VARCHAR(5) DEFAULT 'PA';

-- Repayment model fields
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS principal_payment_type VARCHAR(20);
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS interest_payment_timing VARCHAR(20) DEFAULT 'PERIODIC';
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS grace_period_type VARCHAR(20) DEFAULT 'NONE';
ALTER TABLE loan_products ADD COLUMN IF NOT EXISTS grace_period_duration INT DEFAULT 0;

-- Note: payment_frequency already exists from V5, will be replaced by allowed_payment_frequencies in V8
