-- Add status column to investors, migrating from is_active boolean
ALTER TABLE investors ADD COLUMN status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

-- Migrate existing data: inactive investors become DISABLED
UPDATE investors SET status = 'DISABLED' WHERE is_active = false;

-- Drop the old is_active column
ALTER TABLE investors DROP COLUMN is_active;
