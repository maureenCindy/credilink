-- V33: Overdue reminder counter on repayment_schedules
--
-- Counts how many overdue reminders have already fired for a single repayment row.
-- The reminder dispatcher uses this with portfolio.max_reminders_per_loan to stop sending
-- overdue alerts after the configured cap — prevents indefinite-overdue spam when an Owner
-- has many AFTER_DUE rules at staggered offsets.
--
-- Reset semantics: implicit. Once a row's status flips out of OVERDUE (payment recorded,
-- manual close, etc.), the dispatcher's status filter excludes it, so the counter becomes
-- irrelevant. No explicit reset is needed for the common path.

ALTER TABLE repayment_schedules
    ADD COLUMN IF NOT EXISTS overdue_reminders_sent INTEGER NOT NULL DEFAULT 0;

COMMENT ON COLUMN repayment_schedules.overdue_reminders_sent IS
    'Number of overdue reminder notifications fired for this repayment row. Capped by portfolio.max_reminders_per_loan.';
