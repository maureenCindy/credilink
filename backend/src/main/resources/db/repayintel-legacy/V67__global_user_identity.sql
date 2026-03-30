-- Phase 1: Global user identity
-- One email = one user record globally.
-- tenant_id remains as "home tenant" (billing/settings owner).

-- Remove tenant-scoped email uniqueness
ALTER TABLE users DROP CONSTRAINT IF EXISTS ukdms6tsnbugy9927cn4kwci01a;
ALTER TABLE users DROP CONSTRAINT IF EXISTS uq_users_tenant_email;

-- Add global email uniqueness
ALTER TABLE users ADD CONSTRAINT users_email_globally_unique UNIQUE (email);

-- Make tenant_id nullable (invited users may not have a home tenant initially)
ALTER TABLE users ALTER COLUMN tenant_id DROP NOT NULL;
