ALTER TABLE tasks ADD COLUMN IF NOT EXISTS automation_rule_id UUID REFERENCES task_automation_rules(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS automation_rule_name VARCHAR(255);
