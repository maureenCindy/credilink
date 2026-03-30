-- Refactor agreement_mode from builder-based (BUILDER_FULL, BUILDER_TRACK, EXTERNAL_TRACK)
-- to document workflow model (NONE, TEMPLATE, UPLOAD)
-- Map: EXTERNAL_TRACK → NONE, BUILDER_FULL/BUILDER_TRACK → TEMPLATE

-- Add template file columns to tenants
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS agreement_template_file_name VARCHAR(255);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS agreement_template_file_path VARCHAR(500);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS agreement_template_uploaded_at TIMESTAMPTZ;

-- Migrate existing mode values
UPDATE tenants SET agreement_mode = 'NONE' WHERE agreement_mode = 'EXTERNAL_TRACK';
UPDATE tenants SET agreement_mode = 'TEMPLATE' WHERE agreement_mode IN ('BUILDER_FULL', 'BUILDER_TRACK');

-- Set default for new tenants
ALTER TABLE tenants ALTER COLUMN agreement_mode SET DEFAULT 'NONE';
