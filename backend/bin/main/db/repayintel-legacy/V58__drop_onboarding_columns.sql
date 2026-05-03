-- Remove onboarding fields from tenants — replaced by portfolio setup wizard
ALTER TABLE tenants DROP COLUMN IF EXISTS onboarding_completed;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_mode;
ALTER TABLE tenants DROP COLUMN IF EXISTS auto_send_agreement;
ALTER TABLE tenants DROP COLUMN IF EXISTS allow_external_upload;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_file_name;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_file_path;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_uploaded_at;
