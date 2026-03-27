-- Fix billing_transactions timestamps to use TIMESTAMPTZ (consistent with all other tables)
ALTER TABLE billing_transactions
    ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';
