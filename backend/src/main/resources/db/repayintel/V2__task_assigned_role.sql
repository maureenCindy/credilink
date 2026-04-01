-- Replace assigned_group_id (UUID FK) with assigned_role (role name string)
-- Drop claimedBy/claimedAt — assignedTo now serves both assignment and claim

ALTER TABLE tasks ADD COLUMN assigned_role VARCHAR(50);

-- Migrate existing group assignments to role names
UPDATE tasks t
SET assigned_role = pr.name
FROM portfolio_roles pr
WHERE t.assigned_group_id = pr.id;

-- Drop old columns
ALTER TABLE tasks DROP COLUMN IF EXISTS assigned_group_id;
ALTER TABLE tasks DROP COLUMN IF EXISTS claimed_by;
ALTER TABLE tasks DROP COLUMN IF EXISTS claimed_at;

-- Index for role-based task queries
CREATE INDEX idx_tasks_assigned_role ON tasks (assigned_role, tenant_id, status);
