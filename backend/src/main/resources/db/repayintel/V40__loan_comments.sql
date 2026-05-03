-- V40: Loan comment thread
--
-- Replaces the single-blob `loans.notes` field's UI surface with a proper comment thread.
-- Multiple users can leave timestamped, attributed notes on a loan — primarily intended
-- for negotiation flows (terms back-and-forth) but useful as a general audit/discussion
-- surface.
--
-- The `loans.notes` column itself is intentionally retained for backward compatibility:
-- existing API clients reading the field continue to work, and the create-loan wizard's
-- notes input still writes to it (with the service additionally creating a first comment).
-- A future migration can drop the column once all consumers have moved.
--
-- Backfill copies every loan's existing `notes` content into a single historical comment,
-- attributed to the loan's `created_by` user with `created_at` matching the loan's. Loans
-- with NULL `created_by` (rare legacy rows) are skipped — their content stays in
-- `loans.notes` until manually triaged.

CREATE TABLE loan_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    loan_id UUID NOT NULL,
    author_id UUID NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT fk_loan_comments_loan FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
    CONSTRAINT fk_loan_comments_tenant FOREIGN KEY (tenant_id) REFERENCES tenants(id)
);

CREATE INDEX idx_loan_comments_loan_id ON loan_comments(loan_id);
CREATE INDEX idx_loan_comments_tenant_id ON loan_comments(tenant_id);
CREATE INDEX idx_loan_comments_loan_created ON loan_comments(loan_id, created_at);

-- Backfill historical notes into a first comment per loan.
INSERT INTO loan_comments (tenant_id, loan_id, author_id, content, created_at, updated_at)
SELECT
    l.tenant_id,
    l.id,
    l.created_by,
    l.notes,
    l.created_at,
    l.created_at
FROM loans l
WHERE l.notes IS NOT NULL
  AND TRIM(l.notes) <> ''
  AND l.created_by IS NOT NULL;
