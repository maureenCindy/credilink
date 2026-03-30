CREATE TABLE repayment_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    loan_id UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    period_number INT NOT NULL,
    due_date DATE NOT NULL,
    expected_amount DECIMAL(18,2) NOT NULL,
    actual_amount_paid DECIMAL(18,2),
    payment_date DATE,
    variance DECIMAL(18,2),
    outstanding_balance DECIMAL(18,2) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    proof_of_payment_path VARCHAR(500),
    notes TEXT,
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_repayment_schedules_tenant ON repayment_schedules(tenant_id);
CREATE INDEX idx_repayment_schedules_loan ON repayment_schedules(loan_id);
CREATE INDEX idx_repayment_schedules_due_date ON repayment_schedules(tenant_id, due_date, status);
