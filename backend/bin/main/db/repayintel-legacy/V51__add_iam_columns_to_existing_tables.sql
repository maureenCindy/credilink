-- Add columns required by IAM plugin entities to existing RepayIntel tables.
-- IAM's V1 (tenants) and V2 (users) are baselined/skipped since these tables
-- already exist. This migration adds ALL IAM-specific columns that are missing,
-- including those from IAM V10 (audit cols), V17 (profile pic), V21 (2FA).

-- tenants: IAM expects is_active, settings, version, created_by, updated_by
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS settings JSONB;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS created_by VARCHAR(255);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS updated_by VARCHAR(255);

-- users: IAM expects auth_provider, external_id, profile_picture_url,
-- two_factor_enabled, totp_secret, version, created_by, updated_by
ALTER TABLE users ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(50) NOT NULL DEFAULT 'LOCAL';
ALTER TABLE users ADD COLUMN IF NOT EXISTS external_id VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_picture_url VARCHAR(500);
ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret VARCHAR(500);
ALTER TABLE users ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_by VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_by VARCHAR(255);
