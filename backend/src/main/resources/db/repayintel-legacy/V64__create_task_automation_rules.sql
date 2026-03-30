CREATE TABLE task_automation_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    trigger_type VARCHAR(50) NOT NULL,
    -- REPAYMENT_APPROACHING, NEW_LENDER, LOAN_STATUS_CHANGED, RECURRING, LOAN_MATURITY_APPROACHING
    days_offset INT NOT NULL DEFAULT 0,
    -- For REPAYMENT_APPROACHING: days before due date
    -- For LOAN_MATURITY_APPROACHING: days before maturity
    -- For RECURRING: ignored (uses cron_day_of_month)
    cron_day_of_month INT,              -- 1-28 for RECURRING tasks (e.g. 1 = 1st of month)
    loan_status_trigger VARCHAR(30),    -- For LOAN_STATUS_CHANGED: which status triggers the task
    task_title VARCHAR(255) NOT NULL,
    task_description TEXT,
    assignee_role VARCHAR(50) NOT NULL DEFAULT 'Loan Officer',
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',  -- LOW, MEDIUM, HIGH, URGENT
    category VARCHAR(30) NOT NULL DEFAULT 'custom',  -- repayment, document, custom
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_task_auto_rules_portfolio ON task_automation_rules(portfolio_id);
