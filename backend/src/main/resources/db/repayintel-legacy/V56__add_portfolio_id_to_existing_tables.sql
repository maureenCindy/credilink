-- Scope lenders, loans, and tasks to portfolios
ALTER TABLE investors ADD COLUMN IF NOT EXISTS portfolio_id UUID REFERENCES portfolios(id);
ALTER TABLE investors ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE loans ADD COLUMN IF NOT EXISTS portfolio_id UUID REFERENCES portfolios(id);
ALTER TABLE loans ADD COLUMN IF NOT EXISTS is_sample BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS portfolio_id UUID REFERENCES portfolios(id);

CREATE INDEX IF NOT EXISTS idx_investors_portfolio ON investors(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_loans_portfolio ON loans(portfolio_id);
CREATE INDEX IF NOT EXISTS idx_tasks_portfolio ON tasks(portfolio_id);

-- Invite tokens scoped to portfolio
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_to_portfolio_id UUID REFERENCES portfolios(id);
