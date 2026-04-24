ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS income_allocation_ratio NUMERIC(5,4) DEFAULT 1.0;
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS expense_allocation_ratio NUMERIC(5,4) DEFAULT 0.0;
