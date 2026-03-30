-- Add portfolio_id to payments for direct portfolio-scoped queries
ALTER TABLE payments ADD COLUMN IF NOT EXISTS portfolio_id UUID REFERENCES portfolios(id);

-- Backfill from loan → portfolio relationship
UPDATE payments p
SET portfolio_id = l.portfolio_id
FROM loans l
WHERE p.loan_id = l.id AND p.portfolio_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_payments_portfolio ON payments(portfolio_id);
