ALTER TABLE users ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'Active';
ALTER TABLE users ADD COLUMN IF NOT EXISTS status_reason VARCHAR(255);

-- Set existing invited users to Pending status (invite_token present means they haven't accepted yet)
UPDATE users SET status = 'Pending', status_reason = 'Invitation sent', is_active = false WHERE invite_token IS NOT NULL;
