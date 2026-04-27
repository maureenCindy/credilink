-- Drop the denormalized `assigned_by` column from tasks. The audit log already
-- captures the CREATE / REASSIGN events with userId, so the field was redundant
-- and its semantics were ambiguous (original delegator vs most recent reassigner).
--
-- After this migration, the source of truth for "who put this on the team's plate"
-- is the audit_logs entries with entityType = 'Task'.

ALTER TABLE tasks DROP COLUMN assigned_by;
