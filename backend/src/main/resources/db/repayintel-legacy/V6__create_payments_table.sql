CREATE TABLE payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    repayment_schedule_id UUID NOT NULL REFERENCES repayment_schedules(id),
    loan_id UUID NOT NULL REFERENCES loans(id),
    amount DECIMAL(18,2) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    exchange_rate DECIMAL(12,6),
    payment_method VARCHAR(20),
    payment_reference VARCHAR(100),
    payment_date DATE NOT NULL,
    proof_of_payment_path VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING_APPROVAL',
    approved_by UUID,
    approved_at TIMESTAMPTZ,
    rejection_reason TEXT,
    recorded_by UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payments_tenant ON payments(tenant_id);
CREATE INDEX idx_payments_tenant_status ON payments(tenant_id, status);
CREATE INDEX idx_payments_loan ON payments(loan_id);
