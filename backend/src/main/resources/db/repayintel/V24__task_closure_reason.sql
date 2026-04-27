-- Tasks now carry a structured closureReason explaining why they ended in COMPLETED
-- or CANCELLED state — useful for filter queries (e.g. "tasks auto-closed by repayments
-- this month") and for surfacing as a chip in the UI.
--
-- Backfill rule: any pre-existing closed task gets MANUALLY_COMPLETED (the safest default
-- — we have no way to retro-attribute auto-completions). Cancelled tasks get CANCELLED.

ALTER TABLE tasks
    ADD COLUMN closure_reason VARCHAR(30);

UPDATE tasks SET closure_reason = 'MANUALLY_COMPLETED' WHERE status = 'COMPLETED' AND closure_reason IS NULL;
UPDATE tasks SET closure_reason = 'CANCELLED'          WHERE status = 'CANCELLED' AND closure_reason IS NULL;
