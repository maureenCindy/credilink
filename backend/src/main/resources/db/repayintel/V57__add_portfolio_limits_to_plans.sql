-- Portfolio limits on subscription plans
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS max_portfolios INT NOT NULL DEFAULT 1;
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS max_lenders_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS max_loans_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS max_members_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN IF NOT EXISTS cross_portfolio_reporting BOOLEAN NOT NULL DEFAULT false;

-- Update existing plans with portfolio limits
UPDATE subscription_plans SET
    max_portfolios = 1,
    max_lenders_per_portfolio = 1,
    max_loans_per_portfolio = 1,
    max_members_per_portfolio = 1,
    cross_portfolio_reporting = false
WHERE tier = 'STARTER';

UPDATE subscription_plans SET
    max_portfolios = 3,
    max_lenders_per_portfolio = 3,
    max_loans_per_portfolio = 3,
    max_members_per_portfolio = 2,
    cross_portfolio_reporting = true
WHERE tier = 'PRO';

UPDATE subscription_plans SET
    max_portfolios = 999,
    max_lenders_per_portfolio = 999,
    max_loans_per_portfolio = 999,
    max_members_per_portfolio = 999,
    cross_portfolio_reporting = true
WHERE tier = 'MAX';
