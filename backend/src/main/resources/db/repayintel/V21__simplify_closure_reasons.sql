-- Simplify ClosureReason enum to borrower-centric values.
-- Old: MATURED, WRITTEN_OFF, DEFAULTED, EARLY_SETTLEMENT
-- New: FULLY_REPAID, EARLY_SETTLEMENT, REFINANCED, WRITTEN_OFF, CANCELLED

UPDATE loans SET closure_reason = 'FULLY_REPAID' WHERE closure_reason = 'MATURED';
UPDATE loans SET closure_reason = 'WRITTEN_OFF' WHERE closure_reason = 'DEFAULTED';
