-- Switches portfolio role management from "Admin/Finance/Loan Officer are baked into code" to
-- "Owner (tenant-level) is the only system role; everything else is owner-configurable."
--
-- Three changes:
--   1. Add iam_role_name to portfolio_roles. ROLE_MAP becomes a per-row lookup so custom roles
--      can have their own IAM companion role created at runtime.
--   2. Backfill iam_role_name for existing rows so the dynamic ROLE_MAP keeps the same mapping.
--   3. Flip is_system = false on all existing portfolio_role rows. The previously-seeded Admin /
--      Finance / Loan Officer rows survive with their permissions intact, but the Owner can now
--      rename, edit, or delete them like any custom role. Tenant Owner stays special at the
--      auth-context level (StaffPermissionService.hasAccess bypass) — not as a portfolio_role row.

ALTER TABLE portfolio_roles
    ADD COLUMN iam_role_name VARCHAR(100);

-- Backfill: existing system roles use the original IAM role names so the in-flight permission
-- enforcement keeps working without interruption.
UPDATE portfolio_roles SET iam_role_name = 'portfolio-admin'        WHERE name = 'Admin'        AND iam_role_name IS NULL;
UPDATE portfolio_roles SET iam_role_name = 'portfolio-finance'      WHERE name = 'Finance'      AND iam_role_name IS NULL;
UPDATE portfolio_roles SET iam_role_name = 'portfolio-loan-officer' WHERE name = 'Loan Officer' AND iam_role_name IS NULL;

-- Any other existing custom roles get a generated iam_role_name based on their UUID.
UPDATE portfolio_roles
   SET iam_role_name = 'portfolio-role-' || REPLACE(LEFT(id::text, 8), '-', '')
 WHERE iam_role_name IS NULL;

ALTER TABLE portfolio_roles
    ALTER COLUMN iam_role_name SET NOT NULL,
    ADD CONSTRAINT portfolio_roles_iam_role_name_unique UNIQUE (iam_role_name);

-- Demote the previously-system roles to custom. Their permissions JSON is preserved; the only
-- difference is the Owner can now rename / delete them like any other role they've created.
UPDATE portfolio_roles SET is_system = FALSE WHERE is_system = TRUE;
