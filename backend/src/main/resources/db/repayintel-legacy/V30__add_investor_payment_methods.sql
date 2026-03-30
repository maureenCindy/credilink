CREATE TABLE investor_payment_methods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    investor_id UUID NOT NULL REFERENCES investors(id) ON DELETE CASCADE,
    method VARCHAR(20) NOT NULL,
    label VARCHAR(100) NOT NULL,
    account_name VARCHAR(255),
    account_number VARCHAR(500),
    bank_name VARCHAR(100),
    branch_code VARCHAR(20),
    mobile_provider VARCHAR(50),
    is_default BOOLEAN NOT NULL DEFAULT false,
    tenant_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_investor_payment_methods_investor ON investor_payment_methods(investor_id);

-- Seed from existing investor bank details
INSERT INTO investor_payment_methods (investor_id, method, label, account_name, account_number, bank_name, branch_code, is_default, tenant_id)
SELECT
    id,
    'BANK_TRANSFER',
    COALESCE(bank_name, 'Bank Account'),
    first_name || ' ' || surname,
    bank_account_number,
    bank_name,
    bank_branch_code,
    true,
    tenant_id
FROM investors
WHERE bank_account_number IS NOT NULL AND bank_account_number != '';
