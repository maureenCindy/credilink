-- Add workspace & onboarding fields to tenants
ALTER TABLE tenants ADD COLUMN timezone VARCHAR(50) DEFAULT 'Africa/Harare';
ALTER TABLE tenants ADD COLUMN notification_channel VARCHAR(10) DEFAULT 'email';
ALTER TABLE tenants ADD COLUMN date_format VARCHAR(20) DEFAULT 'DD/MM/YYYY';
ALTER TABLE tenants ADD COLUMN number_format VARCHAR(20) DEFAULT '1,234.56';
ALTER TABLE tenants ADD COLUMN agreement_mode VARCHAR(30) DEFAULT 'BUILDER_FULL';
ALTER TABLE tenants ADD COLUMN allow_external_upload BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tenants ADD COLUMN onboarding_completed BOOLEAN NOT NULL DEFAULT false;
