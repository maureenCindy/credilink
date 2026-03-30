ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS verdict_green_max_rate NUMERIC(5,2) DEFAULT 6.00;
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS verdict_green_max_tenor INT DEFAULT 12;
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS verdict_amber_max_rate NUMERIC(5,2) DEFAULT 10.00;
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS verdict_amber_max_tenor INT DEFAULT 24;
