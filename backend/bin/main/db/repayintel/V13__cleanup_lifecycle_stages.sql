-- Remove old lifecycle stages that no longer exist in the simplified model
DELETE FROM portfolio_lifecycle_stages WHERE stage IN (
    'PENDING_APPROVAL', 'AWAITING_AGREEMENT', 'DEFAULTED', 'WRITTEN_OFF', 'MATURED'
);

-- Ensure DRAFT, ACTIVE, CLOSED exist and are required for all portfolios
-- (they should already exist from the seeder, but this catches any gaps)
UPDATE portfolio_lifecycle_stages SET is_required = true, is_enabled = true WHERE stage = 'DRAFT';
UPDATE portfolio_lifecycle_stages SET is_required = true, is_enabled = true WHERE stage = 'ACTIVE';
UPDATE portfolio_lifecycle_stages SET is_required = true, is_enabled = true WHERE stage = 'CLOSED';
