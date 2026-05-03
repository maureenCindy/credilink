-- Add ZAR pricing column to subscription_plans
ALTER TABLE subscription_plans ADD COLUMN monthly_price_zar DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Update plan limits and pricing
UPDATE subscription_plans
SET max_investors = 1, max_loans = 1, max_users = 1,
    monthly_price = 0, monthly_price_zar = 0,
    features = 'Basic loan tracking,1 investor,1 loan,Single user'
WHERE tier = 'STARTER';

UPDATE subscription_plans
SET max_investors = 3, max_loans = 3, max_users = 2,
    monthly_price = 49, monthly_price_zar = 899,
    features = 'Everything in Starter,3 investors,3 loans,2 team members,Email notifications,Reports & exports'
WHERE tier = 'PRO';

UPDATE subscription_plans
SET max_investors = 999999, max_loans = 999999, max_users = 999999,
    monthly_price = 149, monthly_price_zar = 2699,
    features = 'Everything in Pro,Unlimited investors,Unlimited loans,Unlimited team members,SMS notifications,Priority support,Custom branding'
WHERE tier = 'MAX';

-- Create billing_transactions table
CREATE TABLE billing_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    target_tier VARCHAR(20) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    provider_reference VARCHAR(255),
    checkout_id VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT now(),
    updated_at TIMESTAMP NOT NULL DEFAULT now()
);

CREATE INDEX idx_billing_transactions_tenant ON billing_transactions(tenant_id);
CREATE INDEX idx_billing_transactions_checkout ON billing_transactions(checkout_id);
