-- Parent record holding lender-level fields for payment instructions.
-- The existing `lender_payment_methods` rows act as the "account details" array
-- of this parent (still capped at 3 with exactly one default). This new table
-- adds the cross-account fields that don't belong on any single account:
--   reference — e.g. "Use loan code as reference"
--   notes     — free-form payment-related notes
--
-- 1:1 with lender; row is created lazily on first edit.

CREATE TABLE lender_payment_instructions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id  UUID NOT NULL REFERENCES tenants(id),
    lender_id  UUID NOT NULL UNIQUE REFERENCES lenders(id) ON DELETE CASCADE,
    reference  VARCHAR(120),
    notes      TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_lender_payment_instructions_tenant ON lender_payment_instructions(tenant_id);
