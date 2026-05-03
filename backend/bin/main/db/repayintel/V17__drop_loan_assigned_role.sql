-- assignedRole on loans is superseded by RBAC (which gates access) and the
-- new approval workflow (which gates activation). Officer assignment remains
-- the single source of truth for ownership.

ALTER TABLE loans DROP COLUMN IF EXISTS assigned_role;
