-- Drop the per-task reminder system. TASK_DUE_SOON / TASK_OVERDUE notifications are now
-- dispatched exclusively by the notification subscription scheduler from configurable rules
-- (see NotificationSubscriptionScheduler), so the bespoke task_reminders table and the
-- tenant-level reminder default are no longer needed.
--
-- Defensive against three start states:
--   (a) fresh checkout — both columns + table exist as before, RENAME is the desired path
--   (b) Hibernate's ddl-auto raced ahead and added `task_activation_days_before` (without
--       NOT NULL or default) before Flyway ran — backfill + lock the constraint
--   (c) the rename already partially happened in a prior run — make ops idempotent so a
--       repair/replay is safe
DROP TABLE IF EXISTS task_reminders;

DO $$
DECLARE
    has_old boolean;
    has_new boolean;
BEGIN
    SELECT EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'tenants' AND column_name = 'task_reminder_days_before'
    ) INTO has_old;

    SELECT EXISTS(
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'tenants' AND column_name = 'task_activation_days_before'
    ) INTO has_new;

    -- Make sure the new column exists (nullable for now so the backfill can populate it).
    IF NOT has_new THEN
        ALTER TABLE tenants ADD COLUMN task_activation_days_before integer;
        has_new := true;
    END IF;

    -- Copy values from the old column if it's still around, then drop it.
    IF has_old THEN
        UPDATE tenants
        SET task_activation_days_before = task_reminder_days_before
        WHERE task_activation_days_before IS NULL;
        ALTER TABLE tenants DROP COLUMN task_reminder_days_before;
    END IF;

    -- Anyone left without a value (e.g. rows added between the bad add and this fix) gets
    -- the default of 3 days. Mirrors the entity's Kotlin default.
    UPDATE tenants
    SET task_activation_days_before = 3
    WHERE task_activation_days_before IS NULL;

    -- Lock in NOT NULL + default for future inserts.
    ALTER TABLE tenants ALTER COLUMN task_activation_days_before SET DEFAULT 3;
    ALTER TABLE tenants ALTER COLUMN task_activation_days_before SET NOT NULL;
END $$;
