-- V39: track refinance linkage between loans.
--
-- When a borrower closes loan A with reason=REFINANCED, we want to point at loan B (the
-- replacement). Lets analytics trace refinance chains, calculate "savings since refinance,"
-- and stops the Refinance Candidates panel from re-suggesting a loan that's already been
-- acted on.
--
-- Nullable FK with ON DELETE SET NULL: deleting loan B (the replacement) shouldn't
-- cascade-delete loan A's audit trail; we just lose the link.

ALTER TABLE loans
    ADD COLUMN IF NOT EXISTS refinanced_by_loan_id UUID
        REFERENCES loans(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_loans_refinanced_by_loan_id
    ON loans(refinanced_by_loan_id)
    WHERE refinanced_by_loan_id IS NOT NULL;

COMMENT ON COLUMN loans.refinanced_by_loan_id IS
    'When this loan was closed with reason=REFINANCED, points to the new loan that replaced it. NULL otherwise.';
