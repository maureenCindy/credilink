-- Allow a single payment to be allocated across multiple repayment schedule entries
-- (catch-up scenarios where one bank transfer covers two missed installments).

ALTER TABLE payments ALTER COLUMN repayment_schedule_id DROP NOT NULL;

CREATE TABLE IF NOT EXISTS payment_allocations (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id              UUID NOT NULL REFERENCES tenants(id),
    payment_id             UUID NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
    repayment_schedule_id  UUID NOT NULL REFERENCES repayment_schedules(id) ON DELETE CASCADE,
    amount                 NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_payment_allocations_payment ON payment_allocations(payment_id);
CREATE INDEX idx_payment_allocations_schedule ON payment_allocations(repayment_schedule_id);
