# Sprint 3 Notes — Data Migration

**Date**: 2026-03-28
**Branch**: `feat/iam-migration`
**Plugin Version**: 1.2.2 (no changes needed)

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 3.1 | `294755d` | feat(db): set external_id on existing users for IAM link (V52) |
| 3.2-3.3 | `ce4bb9b` | feat(iam): implement role migration and user-role assignment |
| 3.4 | `8bd0eef` | feat(iam): add resource seeder for domain entities |
| 3.5 | `03343e4` | feat(iam): add StaffGroup to IAM group/role migrator |

---

## Architecture: Shared Tables, Not Separate Users

**Key realization**: Since IAM v1.2.2 uses `CREATE TABLE IF NOT EXISTS` on `tenants` and `users`, these tables are **shared** between RepayIntel and IAM. There is no separate `iam_users` table — IAM reads from the same `users` table that RepayIntel writes to.

This simplified the migration significantly:
- **No user data copy needed** — users already exist in the shared table
- **Only `external_id` needs populating** — V52 sets `external_id = id::text` for the claims enricher
- **Roles and permissions are IAM-only** — created in `iam_roles`, `iam_permissions` (separate tables)

### Migration Execution Order

```
1. RepayIntel Flyway (V1-V52) — creates all domain tables + adds IAM columns
2. IAM Flyway (V1-V4) — creates IAM-specific tables (IF NOT EXISTS on shared ones)
3. ApplicationReadyEvent listeners:
   Order(10): IamDataMigrator — creates roles, assigns to users
   Order(11): RepayIntelResourceSeeder — registers domain resources
   Order(12): StaffGroupMigrator — maps StaffGroups to IAM groups
```

---

## Decision Log

### D1: ApplicationReadyEvent Over Flyway for Cross-Schema Migration

**Decision**: Use `@EventListener(ApplicationReadyEvent)` instead of Flyway migrations for data that spans both RepayIntel and IAM tables.

**Why**: RepayIntel Flyway runs before IAM Flyway. A RepayIntel V53 migration can't INSERT into `iam_roles` because that table doesn't exist until IAM Flyway runs. ApplicationReadyEvent runs after ALL Flyways and Hibernate validation.

**Trade-off**: Not tracked in Flyway history (no rollback via Flyway). Mitigated by idempotency — every listener checks before creating. Running `bootRun` twice produces the same result.

### D2: Shared Users Table Eliminates Data Copy

**Decision**: No separate `iam_users` table. IAM and RepayIntel share `users` with IAM columns added by V51.

**Why**: IAM v1.2.2's `CREATE TABLE IF NOT EXISTS users` is a no-op when the table exists. IAM's entity maps to the same table. The `external_id = id::text` field lets the claims enricher do a self-referential lookup.

**Impact**: Simpler than the original plan (which called for copying users between tables). Sprint 4 auth cutover is also simpler since IAM can authenticate directly against existing users.

### D3: Idempotent Migrators With Ordered Execution

**Decision**: All three migrators (IamDataMigrator, RepayIntelResourceSeeder, StaffGroupMigrator) are idempotent and ordered via `@Order(10, 11, 12)`.

**Why**: Must run in sequence — roles before resources (resources need the tenant to exist), resources before StaffGroup migration (StaffGroup permissions reference resources).

---

## Lessons Learned

### L1: Fresh DB Has No Data to Migrate

On a clean database, all three migrators run but find 0 tenants/users/groups — they exit immediately. This is correct behavior. The migrators will populate data when a real tenant signs up and the app restarts (or via a manual trigger).

### L2: PermissionEffect Enum Must Be Imported

IAM's `PermissionEffect` is an enum (`ALLOW`, `DENY`), not a string. Must import `dev.mpofusindie.iam.model.PermissionEffect` explicitly.

---

## Test Summary

```
Sprint 3 tests: 8 new (30 total)
├── IamDataMigratorTest: 3 tests (role creation, idempotent, empty tenant)
├── RepayIntelResourceSeederTest: 3 tests (all resources, empty, failure handling)
├── StaffGroupMigratorTest: 2 tests (full migration, skip existing)
```

---

## Sprint Exit State

- V52 migration: sets external_id on all existing users
- IamDataMigrator: creates OWNER/STAFF/LENDER roles per tenant, assigns to users
- RepayIntelResourceSeeder: registers 8 domain resources with actions
- StaffGroupMigrator: converts StaffGroups to IAM groups with matching permissions
- All migrators idempotent, ordered, and conditional on iam.enabled
- Both Flyway instances run successfully (52 RepayIntel + 4 IAM)
- 30 unit tests passing
- Ready for Sprint 4 (backend auth cutover)
