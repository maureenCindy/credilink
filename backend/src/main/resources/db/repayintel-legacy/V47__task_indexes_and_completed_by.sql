ALTER TABLE tasks ADD COLUMN completed_by UUID;

CREATE INDEX idx_tasks_tenant_status ON tasks (tenant_id, status);
CREATE INDEX idx_tasks_group_status ON tasks (assigned_group_id, status);
CREATE INDEX idx_tasks_tenant_status_due ON tasks (tenant_id, status, due_date);
CREATE INDEX idx_tasks_loan_due_category ON tasks (loan_id, due_date, category);
