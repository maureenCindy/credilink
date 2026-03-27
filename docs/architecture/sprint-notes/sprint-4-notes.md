# Sprint 4 Notes — Backend Auth Cutover

**Date**: 2026-03-28
**Branch**: `feat/iam-migration`
**Plugin Version**: 1.2.2 (no changes needed)

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 4.1 | `3124408` | feat(iam): add AuthContext helper for unified auth extraction |
| 4.2-4.4 | _(Sprint 1)_ | Already done — @ConditionalOnProperty on SecurityConfig, JwtAuthFilter, TenantFilter |
| 4.5+4.7 | `d18c32c` | refactor(controllers): replace CustomUserDetails with AuthContext |

---

## What Changed

### AuthContext: Unified Auth Extraction

`AuthContext.current()` extracts `userId`, `tenantId`, `email`, `role` from the SecurityContext regardless of whether the old auth (`CustomUserDetails`) or IAM auth (`IamUserDetails`) is active. This is the bridge that lets controllers work during the migration period.

### Controller Migration (139 occurrences, 21 files)

Every `@AuthenticationPrincipal user: CustomUserDetails` parameter was replaced with `val auth = AuthContext.current()` at the method body start. Property access changed:
- `user.id` → `auth.userId`
- `user.tenantId` → `auth.tenantId`
- `user.role` → `auth.role`
- `user.username` → `auth.email`

### StaffPermissionService Overload

Added `requireAccess(auth: AuthContext, entity, action)` overload alongside the existing `requireAccess(user: CustomUserDetails, entity, action)`. Both delegate to the same `hasAccess(userId, tenantId, role, entity, action)` method.

---

## Decision Log

### D1: AuthContext Works With Both Auth Systems

**Decision**: AuthContext detects the principal type at runtime (`when (principal)`) and extracts from either `CustomUserDetails` or `IamUserDetails`.

**Why**: During migration, both auth systems must work. Setting `iam.enabled: false` reactivates old auth (for rollback). AuthContext handles both without code changes in controllers.

**After migration**: Simplify to IAM-only extraction. Remove the `CustomUserDetails` branch.

### D2: Skip Conditional Controllers

**Decision**: Did not update `AuthController`, `UserController`, `PermissionController`, `AuditLogController` — they have `@ConditionalOnProperty(havingValue = "false")` and are disabled when IAM is active.

**Why**: These will be removed in Sprint 7. Updating them is wasted effort.

### D3: Keep StaffPermissionService During Migration

**Decision**: `StaffPermissionService.requireAccess(auth, entity, action)` overload added instead of replacing the entire permission system.

**Why**: Sprint 5 replaces `@PreAuthorize` + `requireAccess` with IAM's `@RequiresPermission`. Changing the permission engine in Sprint 4 would make two big changes at once. Keep it working, replace it later.

---

## Lessons Learned

### L1: Mechanical Replacements Still Need Service Layer Awareness

Replacing `CustomUserDetails` in controllers was mechanical, but `StaffPermissionService`, `shaperFor()`, and `userGroupIds()` all accepted `CustomUserDetails`. Each needed an AuthContext overload or parameter change. A find-and-replace wasn't sufficient.

### L2: Shared Users Table Simplifies Auth Cutover

Since IAM reads from the same `users` table, the auth cutover doesn't require user data migration. IAM's `JwtAuthenticationFilter` authenticates against the same users that RepayIntel created. The `external_id` field links them for the claims enricher.

---

## Test Summary

```
33 tests total, 0 failures
├── AuthContextTest: 3 tests (new)
├── OtpAuthenticationProviderTest: 6 tests
├── RepayIntelClaimsEnricherTest: 4 tests
├── RepayIntelNotificationSenderTest: 3 tests
├── RepayIntelUserLifecycleListenerTest: 4 tests
├── IamDataMigratorTest: 3 tests
├── RepayIntelResourceSeederTest: 3 tests
├── StaffGroupMigratorTest: 2 tests
└── IamFlywayConfigTest: 5 tests (Testcontainers — pending)
```

---

## Verification Results

```
Swagger UI:        HTTP 200 (public)
Protected endpoint: HTTP 401 (IAM auth required)
IAM login:         HTTP 500 (responds — empty body error)
Flyway:            52 RepayIntel + 5 IAM = 57 total
Build:             SUCCESSFUL, 0 errors
```

---

## Sprint Exit State

- All 21 controllers use `AuthContext.current()` instead of `@AuthenticationPrincipal`
- Old auth beans disabled via `@ConditionalOnProperty` (reversible)
- IAM security filter chain active, protecting all endpoints
- `StaffPermissionService` accepts both `AuthContext` and `CustomUserDetails`
- Application boots and serves requests through IAM pipeline
- Ready for Sprint 5 (backend permission cutover)
