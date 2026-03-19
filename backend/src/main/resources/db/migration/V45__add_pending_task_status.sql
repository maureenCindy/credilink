-- Backfill existing OPEN repayment sub-tasks to PENDING if their due_date is far in the future
-- (beyond the tenant's task_reminder_days_before window)
UPDATE tasks
SET status = 'PENDING'
WHERE status = 'OPEN'
  AND category = 'REPAYMENT'
  AND parent_task_id IS NOT NULL
  AND due_date > CURRENT_DATE + (
    SELECT COALESCE(t.task_reminder_days_before, 3)
    FROM tenants t
    WHERE t.id = tasks.tenant_id
  ) * INTERVAL '1 day';

-- Delete unsent task reminders for newly-PENDING tasks (scheduler will recreate when activated)
DELETE FROM task_reminders
WHERE sent_at IS NULL
  AND task_id IN (
    SELECT id FROM tasks WHERE status = 'PENDING'
  );
