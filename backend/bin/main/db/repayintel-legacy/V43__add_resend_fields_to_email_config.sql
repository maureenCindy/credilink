-- Add Resend fields to tenant email configs
ALTER TABLE tenant_email_configs ADD COLUMN resend_api_key VARCHAR(500);
ALTER TABLE tenant_email_configs ADD COLUMN resend_from_address VARCHAR(255);
ALTER TABLE tenant_email_configs ADD COLUMN resend_from_name VARCHAR(255);
