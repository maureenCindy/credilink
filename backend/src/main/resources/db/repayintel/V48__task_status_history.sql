CREATE TABLE task_status_history (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id     UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    from_status VARCHAR(20),
    to_status   VARCHAR(20) NOT NULL,
    changed_by  UUID,
    changed_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_tsh_task ON task_status_history (task_id);
CREATE INDEX idx_tsh_tenant_changed ON task_status_history (tenant_id, changed_at);
CREATE INDEX idx_tsh_changed_by ON task_status_history (changed_by, tenant_id);
