CREATE TABLE portfolio_reminder_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    trigger_type VARCHAR(20) NOT NULL,        -- BEFORE_DUE, ON_DUE, AFTER_DUE, BEFORE_MATURITY
    days_offset INT NOT NULL DEFAULT 0,       -- e.g. 7 = 7 days before/after
    channels JSONB NOT NULL DEFAULT '["email"]',
    audience_roles JSONB NOT NULL DEFAULT '["Admin"]',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_reminder_rules_portfolio ON portfolio_reminder_rules(portfolio_id);

-- Quiet hours and max reminders stored on portfolio itself
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS quiet_hours_start VARCHAR(5) DEFAULT '22:00';
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS quiet_hours_end VARCHAR(5) DEFAULT '07:00';
ALTER TABLE portfolios ADD COLUMN IF NOT EXISTS max_reminders_per_loan INT DEFAULT 5;
