CREATE TABLE loans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    loan_code VARCHAR(20) NOT NULL,
    investor_id UUID NOT NULL REFERENCES investors(id),
    interest_model VARCHAR(30) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    proceeds DECIMAL(18,2) NOT NULL,
    principal_amount DECIMAL(18,2) NOT NULL,
    interest_rate DECIMAL(8,6) NOT NULL,
    effective_rate DECIMAL(8,6),
    disbursement_date DATE NOT NULL,
    maturity_date DATE NOT NULL,
    repayment_periods INT NOT NULL,
    tenor_months DECIMAL(6,2),
    tenor_days INT,
    total_interest DECIMAL(18,2),
    maturity_amount DECIMAL(18,2),
    monthly_repayment DECIMAL(18,2),
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    asset_class VARCHAR(50),
    exchange_rate_at_disburse DECIMAL(12,6),
    notes TEXT,
    assigned_officer_id UUID,
    created_by UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_loans_tenant_code UNIQUE (tenant_id, loan_code)
);

CREATE INDEX idx_loans_tenant_id ON loans(tenant_id);
CREATE INDEX idx_loans_tenant_investor ON loans(tenant_id, investor_id);
CREATE INDEX idx_loans_tenant_status ON loans(tenant_id, status);
