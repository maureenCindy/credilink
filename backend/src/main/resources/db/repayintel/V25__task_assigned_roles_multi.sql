-- Phase 2 of role-assignment redesign: a task can have multiple assigned roles.
-- Replace the single `assigned_role` column with a join table, backfilling existing
-- single-role assignments into the new shape.

CREATE TABLE task_assigned_roles (
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    role    VARCHAR(50) NOT NULL,
    PRIMARY KEY (task_id, role)
);

CREATE INDEX idx_task_assigned_roles_role ON task_assigned_roles(role);

-- Backfill: copy existing single-role assignments into the new table.
INSERT INTO task_assigned_roles (task_id, role)
SELECT id, assigned_role
FROM tasks
WHERE assigned_role IS NOT NULL AND assigned_role <> '';

-- Drop the old column. The 8 JPQL queries that filtered by `assigned_role = X`
-- have been rewritten to use `:role MEMBER OF t.assignedRoles`.
ALTER TABLE tasks DROP COLUMN assigned_role;
