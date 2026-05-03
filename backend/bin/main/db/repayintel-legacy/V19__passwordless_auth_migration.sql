-- Make password_hash nullable for passwordless auth
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- Add OTP columns
ALTER TABLE users ADD COLUMN otp_code VARCHAR(255);
ALTER TABLE users ADD COLUMN otp_expires_at TIMESTAMPTZ;

-- Add Google OAuth ID
ALTER TABLE users ADD COLUMN google_id VARCHAR(255);
CREATE INDEX idx_users_google_id ON users(google_id);

-- Add staff_group_id to users (direct FK, replaces staff_group_members for simple lookup)
ALTER TABLE users ADD COLUMN staff_group_id UUID REFERENCES staff_groups(id);

-- Update role values: ADMIN -> STAFF, remove LOAN_OFFICER and FINANCE
UPDATE users SET role = 'STAFF' WHERE role IN ('ADMIN', 'LOAN_OFFICER', 'FINANCE');

-- Update subscription tier values
UPDATE tenants SET subscription_tier = 'PRO' WHERE subscription_tier = 'PROFESSIONAL';
UPDATE tenants SET subscription_tier = 'MAX' WHERE subscription_tier = 'ENTERPRISE';

-- Update subscription_plans table
UPDATE subscription_plans SET tier = 'PRO' WHERE tier = 'PROFESSIONAL';
UPDATE subscription_plans SET tier = 'MAX' WHERE tier = 'ENTERPRISE';

-- Add new tenant columns per PRD
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS preferred_currency VARCHAR(3) DEFAULT 'USD';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS country VARCHAR(50);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS auto_send_agreement BOOLEAN NOT NULL DEFAULT true;
