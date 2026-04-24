-- Simplify loan lifecycle: 8 statuses → 3 (DRAFT, ACTIVE, CLOSED)
-- Add risk_state (computed) and closure_reason fields

ALTER TABLE loans ADD COLUMN IF NOT EXISTS risk_state VARCHAR(20) DEFAULT 'HEALTHY';
ALTER TABLE loans ADD COLUMN IF NOT EXISTS closure_reason VARCHAR(20);

-- Map old statuses to new simplified model
-- PENDING_APPROVAL and AWAITING_AGREEMENT → DRAFT
UPDATE loans SET status = 'DRAFT' WHERE status IN ('PENDING_APPROVAL', 'AWAITING_AGREEMENT');

-- DEFAULTED → CLOSED with closure_reason
UPDATE loans SET status = 'CLOSED', closure_reason = 'DEFAULTED' WHERE status = 'DEFAULTED';

-- WRITTEN_OFF → CLOSED with closure_reason
UPDATE loans SET status = 'CLOSED', closure_reason = 'WRITTEN_OFF' WHERE status = 'WRITTEN_OFF';

-- MATURED → CLOSED with closure_reason
UPDATE loans SET status = 'CLOSED', closure_reason = 'MATURED' WHERE status = 'MATURED';

-- Existing CLOSED without reason → assume MATURED
UPDATE loans SET closure_reason = 'MATURED' WHERE status = 'CLOSED' AND closure_reason IS NULL;

-- Set risk_state for active loans with overdue repayments
UPDATE loans SET risk_state = 'DELINQUENT'
WHERE status = 'ACTIVE' AND id IN (
    SELECT DISTINCT loan_id FROM repayment_schedules
    WHERE status = 'OVERDUE'
);
