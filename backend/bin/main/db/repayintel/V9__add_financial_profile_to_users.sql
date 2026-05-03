-- Financial profile for affordability calculations
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_income NUMERIC(18,2);
ALTER TABLE users ADD COLUMN IF NOT EXISTS monthly_expenses NUMERIC(18,2);
ALTER TABLE users ADD COLUMN IF NOT EXISTS safe_installment_ratio NUMERIC(5,4) DEFAULT 0.25;
