ALTER TABLE tasks
    ADD COLUMN IF NOT EXISTS repayment_schedule_id UUID;

CREATE INDEX IF NOT EXISTS idx_tasks_repayment_schedule_rule
    ON tasks (repayment_schedule_id, automation_rule_id);
