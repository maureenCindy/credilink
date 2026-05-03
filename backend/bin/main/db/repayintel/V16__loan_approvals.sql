-- Loan approval workflow
-- Approvals act as gates on loan activation. Configurable per portfolio.

ALTER TABLE portfolios
    ADD COLUMN IF NOT EXISTS required_approvers       INT          NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS enforce_maker_checker    BOOLEAN      NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS eligible_approver_roles  JSONB        NOT NULL DEFAULT '["Admin"]'::jsonb;

ALTER TABLE loans
    ADD COLUMN IF NOT EXISTS submitted_for_approval_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS loan_approvals (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id       UUID NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
    tenant_id     UUID NOT NULL REFERENCES tenants(id),
    portfolio_id  UUID NOT NULL REFERENCES portfolios(id),
    approver_id   UUID NOT NULL REFERENCES users(id),
    decision      VARCHAR(10) NOT NULL,
    comment       TEXT,
    decided_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_loan_approval_decision CHECK (decision IN ('APPROVED','REJECTED'))
);

CREATE INDEX idx_loan_approvals_loan ON loan_approvals(loan_id, decided_at DESC);
CREATE INDEX idx_loan_approvals_approver ON loan_approvals(approver_id);
