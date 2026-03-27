-- Add permissions column to staff_groups (stored as comma-separated values)
ALTER TABLE staff_groups ADD COLUMN permissions TEXT;
