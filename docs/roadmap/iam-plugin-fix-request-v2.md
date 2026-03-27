# IAM Plugin Fix Request v2 — Idempotent Migrations

**Date**: 2026-03-27
**Plugin Version**: `dev.mpofusindie:iam-spring-boot-starter:1.2.0`
**Blocker For**: RepayIntel IAM migration, Sprint 1 task 1.5
**Priority**: P0

---

## Context

When a host app already has `tenants` and `users` tables (which any multi-tenant Spring Boot app will), IAM's Flyway migrations fail because they don't use idempotent SQL (`IF NOT EXISTS`). The host app must run IAM migrations in a separate Flyway instance (baselined past V1/V2), but later migrations (V10, V17, V21) ALTER those same shared tables without safety guards.

Additionally, V8 creates an index on `users(tenant_id)` which the host app may already have.

---

## Fix 1: All `CREATE TABLE` should use `IF NOT EXISTS`

**Affected**: V1, V2, V3, V4, V5, V6, V7, V8, V11, V12, V13, V14, V15, V20, V22

**Why**: A host app may have tables with the same name (especially `tenants`, `users`). Even when running in a separate Flyway instance, `CREATE TABLE` will fail if the table exists.

**Change**: Replace all `CREATE TABLE x` with `CREATE TABLE IF NOT EXISTS x`

```sql
-- Before
CREATE TABLE tenants (

-- After
CREATE TABLE IF NOT EXISTS tenants (
```

Files to change (every `CREATE TABLE` statement):
- V1, V2, V3, V4, V5 (+ resource_fields), V6, V7, V8 (5 junction tables)
- V11, V12, V13, V14, V15, V20, V22

---

## Fix 2: All `ALTER TABLE ... ADD COLUMN` should use `IF NOT EXISTS`

**Affected**: V10, V17, V19, V21

**Why**: If a host app's migration adds these columns first (which we do in our V51), IAM's ALTER TABLE fails with "column already exists".

**Change**:

### V10__add_audit_columns.sql (18 ADD COLUMN statements)
```sql
-- Before
ALTER TABLE tenants
    ADD COLUMN version BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN created_by VARCHAR(255),
    ADD COLUMN updated_by VARCHAR(255);

-- After
ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS created_by VARCHAR(255),
    ADD COLUMN IF NOT EXISTS updated_by VARCHAR(255);
```

Apply to all 6 tables in V10: `tenants`, `users`, `roles`, `groups`, `resources`, `permissions`.

### V17__add_profile_picture_url.sql (1 statement)
```sql
-- Before
ALTER TABLE users ADD COLUMN profile_picture_url VARCHAR(500);
-- After
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_picture_url VARCHAR(500);
```

### V19__add_audit_request_metadata.sql (4 statements)
```sql
-- Before
ALTER TABLE audit_logs ADD COLUMN ip_address VARCHAR(45);
-- After
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45);
```
Apply to all 4 columns: `ip_address`, `user_agent`, `description`, `metadata`.

### V21__add_user_2fa_fields.sql (2 statements)
```sql
-- Before
ALTER TABLE users ADD COLUMN two_factor_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN totp_secret VARCHAR(500);
-- After
ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret VARCHAR(500);
```

---

## Fix 3: All `CREATE INDEX` should use `IF NOT EXISTS`

**Affected**: V8, V11, V12, V13, V14, V15, V19, V20, V22

**Why**: If a host app already has an index with the same name (e.g., `idx_users_tenant` from V8), the migration fails. This is especially likely for `users(tenant_id)` which any multi-tenant app will index.

**Change**: Replace all `CREATE INDEX` with `CREATE INDEX IF NOT EXISTS`

```sql
-- Before
CREATE INDEX idx_users_tenant ON users(tenant_id);
-- After
CREATE INDEX IF NOT EXISTS idx_users_tenant ON users(tenant_id);
```

Total: ~25 index statements across 9 files.

---

## Fix 4: All `INSERT INTO` should use `ON CONFLICT DO NOTHING`

**Affected**: V6, V16, V18

**Why**: Seed data (system actions, OAuth2 provider resources) may already exist if the host app ran a seeder or previous plugin version.

**Change**:

### V6__create_actions.sql
```sql
-- Before
INSERT INTO actions (code, display_name, category, is_system) VALUES
('read', 'Read', 'CRUD', true), ...

-- After
INSERT INTO actions (code, display_name, category, is_system) VALUES
('read', 'Read', 'CRUD', true), ...
ON CONFLICT (code) DO NOTHING;
```

### V16__migrate_existing_auth_providers.sql
Add `ON CONFLICT DO NOTHING` to both INSERT statements.

### V18__register_oauth2_providers_resource.sql
Add `ON CONFLICT DO NOTHING` to the INSERT.

---

## Summary

| Fix | Files | Statements | Effort |
|-----|-------|------------|--------|
| `CREATE TABLE IF NOT EXISTS` | 15 migrations | ~25 statements | Small |
| `ADD COLUMN IF NOT EXISTS` | 4 migrations | ~25 statements | Small |
| `CREATE INDEX IF NOT EXISTS` | 9 migrations | ~25 statements | Small |
| `INSERT ... ON CONFLICT` | 3 migrations | ~4 statements | Small |
| **Total** | **19 of 22 migrations** | **~79 statements** | **~30 min** |

**All changes are backward-compatible** — `IF NOT EXISTS` and `ON CONFLICT DO NOTHING` are no-ops when the objects don't exist yet (fresh DB). They only matter when a host app has pre-existing tables.

---

## Why This Matters for Any Consumer

Any Spring Boot app that adopts the IAM plugin will likely have:
- A `tenants` table (multi-tenant apps)
- A `users` table (virtually every app)
- Indexes on `tenant_id` columns

Without idempotent migrations, the plugin can only be adopted by apps with a completely empty database — which defeats the purpose of a drop-in starter. Making migrations idempotent is a one-time investment that removes this adoption barrier for all consumers.

---

## Acceptance Criteria

After this fix, the following scenario should work:

```
1. Host app has existing `tenants` and `users` tables with domain-specific columns
2. Host app adds iam-spring-boot-starter dependency
3. Host app runs IAM Flyway (either shared or separate instance)
4. IAM migrations CREATE TABLE IF NOT EXISTS — skips tenants/users (already exist)
5. IAM migrations ADD COLUMN IF NOT EXISTS — adds missing IAM columns to existing tables
6. IAM migrations CREATE INDEX IF NOT EXISTS — skips duplicate indexes
7. Application starts successfully with both host app and IAM tables present
```

Publish as **v1.2.1** when ready.
