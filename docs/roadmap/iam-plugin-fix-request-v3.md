# IAM Plugin Fix Request v3 — Audit Table Name Collision

**Date**: 2026-03-27
**Plugin Version**: `dev.mpofusindie:iam-spring-boot-starter:1.2.1`
**Blocker For**: RepayIntel IAM migration, Sprint 1 task 1.5
**Priority**: P0
**Publish As**: v1.2.2

---

## Problem

IAM migration V3 (`create_audit_tables.sql`) creates an `audit_logs` table with IAM-specific columns:

```sql
CREATE TABLE IF NOT EXISTS audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id),
    actor_id    UUID NOT NULL,          -- IAM-specific
    actor_email VARCHAR(255) NOT NULL,  -- IAM-specific
    entity_type VARCHAR(50) NOT NULL,
    entity_id   UUID,
    action      VARCHAR(50) NOT NULL,
    old_value   JSONB,                  -- IAM-specific (RepayIntel uses before_state)
    new_value   JSONB,                  -- IAM-specific (RepayIntel uses after_state)
    ...
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id);  -- FAILS
```

Host apps commonly have their own `audit_logs` table with different columns. RepayIntel's `audit_logs` uses `user_id` (not `actor_id`), `before_state`/`after_state` (not `old_value`/`new_value`), and `user_role`.

**What happens**:
1. `CREATE TABLE IF NOT EXISTS audit_logs` — correctly skipped (table already exists)
2. `CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id)` — **FAILS** with `ERROR: column "actor_id" does not exist`

The `IF NOT EXISTS` on the table is correct, but the index references a column that doesn't exist in the host app's version of the table.

---

## Root Cause

`audit_logs` is a generic table name that almost every application uses. IAM's audit table tracks IAM-specific events (permission changes, role assignments, auth attempts) with IAM-specific columns. It should not share a table name with the host app's domain audit log.

---

## Fix

Rename IAM's audit table from `audit_logs` to `iam_audit_logs` in V3:

```sql
-- Before
CREATE TABLE IF NOT EXISTS audit_logs (
    ...
    actor_id    UUID NOT NULL,
    actor_email VARCHAR(255) NOT NULL,
    ...
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id);

-- After
CREATE TABLE IF NOT EXISTS iam_audit_logs (
    ...
    actor_id    UUID NOT NULL,
    actor_email VARCHAR(255) NOT NULL,
    ...
);
CREATE INDEX IF NOT EXISTS idx_iam_audit_logs_actor_id ON iam_audit_logs(actor_id);
```

Also update the JPA entity annotation:

```kotlin
// Before
@Entity
@Table(name = "audit_logs")
class AuditLog { ... }

// After
@Entity
@Table(name = "iam_audit_logs")
class AuditLog { ... }
```

And update any repository queries or service code that references the table name directly.

---

## Files to Change

| File | Change |
|------|--------|
| `V3__create_audit_tables.sql` | Rename `audit_logs` → `iam_audit_logs` in CREATE TABLE and all CREATE INDEX |
| `AuditLog.kt` (entity) | `@Table(name = "iam_audit_logs")` |
| `AuditLogRepository.kt` | Verify no hardcoded table name in `@Query` |
| `AuditService.kt` / `AuditLogService.kt` | Verify no hardcoded table name |
| `AuditLogController.kt` | No change needed (uses repository, not raw SQL) |

**Effort**: ~10 minutes

---

## Why Not Just Prefix All IAM Tables?

A broader fix would be to prefix every IAM table with `iam_` (e.g., `iam_roles`, `iam_resources`, `iam_users`). This would eliminate ALL table name collisions. However:

- `tenants` and `users` are intentionally shared with the host app (host app owns them, IAM adds columns)
- `roles`, `groups`, `resources`, `actions`, `permissions` — generic but unlikely to collide in most apps
- `audit_logs` — **very likely to collide** (almost every app has one)

So the minimal fix is to rename only `audit_logs` → `iam_audit_logs`. If more collisions surface in the future, consider a configurable table prefix: `iam.database.table-prefix: iam_`.

---

## Acceptance Criteria

After the fix:

1. Host app with existing `audit_logs` table starts without errors
2. IAM creates `iam_audit_logs` as a separate table
3. IAM audit endpoints (`GET /api/iam/v1/audit-logs`) read from `iam_audit_logs`
4. Host app's `audit_logs` table is untouched
5. Fresh DB (no pre-existing tables) also works correctly
