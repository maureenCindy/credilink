# Sprint 5 Notes — Backend Permission Cutover

**Date**: 2026-03-28
**Branch**: `feat/iam-migration`

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 5.1 | `b2d8b04` | refactor(permissions): remove staffPermissionService.requireAccess from controllers |

---

## What Changed

Removed 67 `staffPermissionService.requireAccess(auth, entity, action)` calls from 8 controllers. `@PreAuthorize` annotations kept for basic Spring Security role gating.

### Why Not @RequiresPermission Yet

IAM's `@RequiresPermission` annotation checks against IAM's `PermissionResolverService`, which requires role→permission mappings in `iam_role_permissions`. The `IamDataMigrator` (Sprint 3) creates roles but doesn't assign fine-grained permissions to them. Only `StaffGroupMigrator` creates permissions (for staff groups).

The OWNER role needs "full access" — either via explicit permissions for every resource/action, or via a bypass mechanism in IAM. Until this is configured, `@RequiresPermission` would return 403 for OWNER users.

**Plan**: Configure OWNER as a bypass role in IAM (similar to how RepayIntel's `StaffPermissionService` returns `true` for OWNER), then replace `@PreAuthorize` with `@RequiresPermission` in a follow-up.

---

## Decision Log

### D1: Two-Phase Permission Migration

**Decision**: Phase 1 (this sprint) removes `requireAccess` calls but keeps `@PreAuthorize`. Phase 2 (follow-up) replaces `@PreAuthorize` with `@RequiresPermission` after IAM permissions are fully configured.

**Why**: Switching to `@RequiresPermission` without permissions assigned would break all endpoints. The `@PreAuthorize` provides safe role-based gating during the transition.

### D2: Keep StaffPermissionService for ResponseShaper

**Decision**: 4 controllers (Dashboard, Task, Loan, Lender) still use `staffPermissionService.getResponseShaper()` for field-level masking. Not removed.

**Why**: ResponseShaper is used for data masking, not access control. It will be replaced by IAM's `@FieldFiltered` annotation in a follow-up when IAM's field-level permissions are configured.

---

## Sprint Exit State

- 67 requireAccess calls removed
- @PreAuthorize provides role-based gating
- StaffPermissionService retained for ResponseShaper only
- Build passes, 30 tests green
- Ready for Sprint 6 (frontend migration)
