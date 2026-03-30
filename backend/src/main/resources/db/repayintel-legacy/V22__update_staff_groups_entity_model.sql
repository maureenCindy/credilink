-- Migrate staff_groups from CSV permissions to entity-based JSONB model
ALTER TABLE staff_groups ADD COLUMN colour VARCHAR(20) DEFAULT 'blue';
ALTER TABLE staff_groups ADD COLUMN is_system BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE staff_groups ADD COLUMN feature_access JSONB DEFAULT '{}';
ALTER TABLE staff_groups ADD COLUMN field_visibility JSONB DEFAULT '{}';

-- Drop legacy CSV permissions column
ALTER TABLE staff_groups DROP COLUMN IF EXISTS permissions;
