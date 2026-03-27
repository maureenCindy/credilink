# IAM Plugin Migration — Sprint Plan

**Date**: 2026-03-27
**Reference**: [Implementation Guide](./iam-migration-implementation.md)
**Estimation**: 7 sprints, ~5-7 weeks total (1 week per sprint)
**Branch Strategy**: Feature branch `feat/iam-migration` with sprint sub-branches

---

## Sprint 1: Infrastructure & Plugin Bootstrap

**Goal**: IAM starter running alongside existing auth. App still works on old auth.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 1.1 | Add Redis to docker-compose | `feat(infra): add Redis service to docker-compose` | `infra/docker-compose.yml` |
| 1.2 | Add IAM starter + Redis dependencies to Gradle | `feat(deps): add iam-spring-boot-starter and spring-data-redis` | `backend/build.gradle.kts` |
| 1.3 | Add IAM configuration to application.yml (disabled) | `feat(config): add IAM plugin configuration (disabled)` | `backend/src/main/resources/application.yml`, `application-dev.yml` |
| 1.4 | Verify Flyway migration coexistence (IAM + RepayIntel) | `test(db): verify IAM and RepayIntel Flyway migrations coexist` | Test run + any migration renumbering if conflicts found |
| 1.5 | Enable IAM plugin, verify startup with both auth systems | `feat(iam): enable IAM plugin alongside existing auth` | `application.yml` (`iam.enabled: true`) |
| 1.6 | Add `iam.security.additional-permit-all` for existing public endpoints | `feat(iam): configure IAM to permit RepayIntel public endpoints` | `application.yml` |

**Exit Criteria**: App starts with IAM enabled, existing auth still works, IAM endpoints respond at `/api/iam/v1/`.

---

## Sprint 2: SPI Extension Beans

**Goal**: All RepayIntel-specific IAM extensions implemented and unit-tested.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 2.1 | Create `OtpAuthenticationProvider` implementing `IamAuthenticationProvider` | `feat(iam): implement OTP authentication provider SPI` | New: `iam/OtpAuthenticationProvider.kt` |
| 2.2 | Create `RepayIntelClaimsEnricher` implementing `IamJwtClaimsEnricher` | `feat(iam): implement JWT claims enricher with domain data` | New: `iam/RepayIntelClaimsEnricher.kt` |
| 2.3 | Create `RepayIntelNotificationSender` implementing `IamNotificationSender` | `feat(iam): implement notification sender wiring to EmailService` | New: `iam/RepayIntelNotificationSender.kt` |
| 2.4 | Create `RepayIntelSecurityCustomizer` implementing `IamSecurityCustomizer` | `feat(iam): implement security customizer for RepayIntel public endpoints` | New: `iam/RepayIntelSecurityCustomizer.kt` |
| 2.5 | Create `RepayIntelUserLifecycleListener` implementing `IamUserLifecycleListener` | `feat(iam): implement user lifecycle listener for domain sync` | New: `iam/RepayIntelUserLifecycleListener.kt` |
| 2.6 | Register `otp` in `iam.auth.enabled-providers` config | `feat(config): enable OTP authentication provider` | `application.yml` |
| 2.7 | Write unit tests for all SPI beans | `test(iam): add unit tests for SPI extension beans` | New: `test/iam/*Test.kt` |

**Exit Criteria**: All 5 SPI beans compile, are Spring-detected, and pass unit tests.

---

## Sprint 3: Data Migration

**Goal**: Existing users, roles, and permissions migrated to IAM tables. Both systems have the data.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 3.1 | Write Flyway migration: copy users to `iam_users` with `external_id` link | `feat(db): migrate existing users to IAM users table (V200)` | New: `db/migration/V200__migrate_users_to_iam.sql` |
| 3.2 | Write Flyway migration: create IAM roles (OWNER, STAFF, LENDER) per tenant | `feat(db): create IAM roles per tenant (V201)` | New: `db/migration/V201__migrate_roles_to_iam.sql` |
| 3.3 | Write Flyway migration: assign roles to IAM users based on RepayIntel role | `feat(db): assign IAM roles to migrated users (V202)` | New: `db/migration/V202__assign_user_roles.sql` |
| 3.4 | Create `RepayIntelResourceSeeder` — registers resources/actions at startup | `feat(iam): add resource seeder for domain entities` | New: `iam/RepayIntelResourceSeeder.kt` |
| 3.5 | Create `StaffGroupMigrator` — maps StaffGroup permissions to IAM roles | `feat(iam): add StaffGroup to IAM role/permission migrator` | New: `iam/StaffGroupMigrator.kt` |
| 3.6 | Write integration test: verify migrated users can authenticate via IAM | `test(iam): verify migrated users authenticate through IAM` | New: `test/iam/MigrationIntegrationTest.kt` |
| 3.7 | Write integration test: verify resource seeder creates expected resources | `test(iam): verify resource seeder creates domain resources` | New: `test/iam/ResourceSeederTest.kt` |

**Exit Criteria**: All existing users have IAM accounts, roles assigned, resources registered. Tests pass against a migrated DB.

---

## Sprint 4: Backend Auth Cutover

**Goal**: Backend uses IAM for authentication. Old auth code still present but inactive.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 4.1 | Create `AuthContext` helper to extract claims from IAM JWT | `feat(iam): add AuthContext helper for IAM JWT claims extraction` | New: `iam/AuthContext.kt` |
| 4.2 | Disable RepayIntel's `SecurityConfig` (IAM's takes over) | `refactor(security): disable RepayIntel SecurityConfig in favor of IAM` | `config/SecurityConfig.kt` → `@ConditionalOnProperty` disabled |
| 4.3 | Disable RepayIntel's `JwtAuthFilter` | `refactor(security): disable RepayIntel JWT filter (IAM filter active)` | `security/JwtAuthFilter.kt` |
| 4.4 | Disable RepayIntel's `TenantFilter` (IAM sets tenant context) | `refactor(tenant): disable RepayIntel TenantFilter (IAM handles tenant)` | `tenant/TenantFilter.kt` |
| 4.5 | Update `AuthController` — keep OTP request, remove verify/google/refresh/logout | `refactor(auth): slim AuthController to OTP request only` | `controller/AuthController.kt` |
| 4.6 | Configure Google OAuth2 provider in IAM | `feat(iam): configure Google OAuth2 provider` | `application.yml` or DB seed |
| 4.7 | Update all controllers: replace `@AuthenticationPrincipal CustomUserDetails` with `AuthContext` | `refactor(controllers): replace CustomUserDetails with IAM AuthContext` | All controllers (batch) |
| 4.8 | Verify OTP login flow end-to-end through IAM | `test(iam): verify OTP login flow through IAM auth pipeline` | Manual + integration test |
| 4.9 | Verify Google OAuth flow end-to-end through IAM | `test(iam): verify Google OAuth flow through IAM auth pipeline` | Manual + integration test |
| 4.10 | Verify token refresh flow through IAM (cookie-based) | `test(iam): verify cookie-based token refresh through IAM` | Manual + integration test |

**Exit Criteria**: All auth flows work through IAM. Old JWT filter and security config are disabled. App functions normally.

---

## Sprint 5: Backend Permission Cutover

**Goal**: Backend uses IAM for authorization. Old permission code still present but inactive.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 5.1 | Replace `@PreAuthorize` + `staffPermissionService.requireAccess` with `@RequiresPermission` in `LenderController` | `refactor(lenders): replace PreAuthorize with RequiresPermission` | `controller/LenderController.kt` |
| 5.2 | Replace permission checks in `LoanController` | `refactor(loans): replace PreAuthorize with RequiresPermission` | `controller/LoanController.kt` |
| 5.3 | Replace permission checks in `PaymentController` | `refactor(payments): replace PreAuthorize with RequiresPermission` | `controller/PaymentController.kt` |
| 5.4 | Replace permission checks in `TaskController` | `refactor(tasks): replace PreAuthorize with RequiresPermission` | `controller/TaskController.kt` |
| 5.5 | Replace permission checks in `ReportController` | `refactor(reports): replace PreAuthorize with RequiresPermission` | `controller/ReportController.kt` |
| 5.6 | Replace permission checks in `DocumentController` | `refactor(documents): replace PreAuthorize with RequiresPermission` | `controller/DocumentController.kt` |
| 5.7 | Replace permission checks in remaining controllers (Dashboard, Notification, Billing, etc.) | `refactor(controllers): replace PreAuthorize with RequiresPermission in remaining controllers` | Multiple controllers |
| 5.8 | Replace `ResponseShaper` field masking with `@FieldFiltered` annotation | `refactor(permissions): replace ResponseShaper with IAM FieldFiltered` | All services returning shaped responses |
| 5.9 | Disable `StaffPermissionService` | `refactor(permissions): disable StaffPermissionService (IAM enforces)` | `service/StaffPermissionService.kt` |
| 5.10 | Verify all permission scenarios with OWNER, STAFF, LENDER roles | `test(iam): verify permission enforcement for all roles` | Integration tests |

**Exit Criteria**: All endpoints enforce permissions via IAM. No `@PreAuthorize` or `staffPermissionService` calls remain active.

---

## Sprint 6: Frontend Migration

**Goal**: Frontend uses IAM React library for auth and permissions.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 6.1 | Install `@mpofusindie/iam-react` package | `feat(frontend): add @mpofusindie/iam-react dependency` | `frontend/package.json` |
| 6.2 | Add `IAMProvider` wrapper in App.tsx | `feat(frontend): wrap app with IAMProvider` | `frontend/src/App.tsx` |
| 6.3 | Update login page to use IAM auth flow (OTP request stays, verify goes through IAM) | `refactor(frontend): update login page for IAM auth flow` | `frontend/src/pages/auth/LoginPage.tsx` |
| 6.4 | Update Google OAuth flow to use IAM's `useOAuth2` hook | `refactor(frontend): update Google OAuth to use IAM useOAuth2` | `frontend/src/pages/auth/LoginPage.tsx`, `hooks/useAuth.ts` |
| 6.5 | Add OAuth2 callback page using IAM's `OAuth2Callback` component | `feat(frontend): add IAM OAuth2 callback page` | New: `frontend/src/pages/auth/OAuth2CallbackPage.tsx` |
| 6.6 | Replace `auth.store.ts` token management with IAMProvider state | `refactor(frontend): replace Zustand auth store with IAMProvider` | `frontend/src/stores/auth.store.ts` |
| 6.7 | Update `client.ts` API interceptors for IAM token format | `refactor(frontend): update API client for IAM JWT` | `frontend/src/api/client.ts` |
| 6.8 | Replace `PermissionProvider` with `usePermissions` from IAM React | `refactor(frontend): replace PermissionProvider with IAM usePermissions` | `frontend/src/providers/PermissionProvider.tsx`, all consumers |
| 6.9 | Replace `<Can>` component with `<ActionGuard>` | `refactor(frontend): replace Can with IAM ActionGuard` | All pages using `<Can>` |
| 6.10 | Replace `<Field>` component with `<FieldGuard>` | `refactor(frontend): replace Field with IAM FieldGuard` | All pages using `<Field>` |
| 6.11 | Replace `PermissionRoute` / `OwnerRoute` with IAM `ProtectedRoute` | `refactor(frontend): replace route guards with IAM ProtectedRoute` | `frontend/src/routes/` |
| 6.12 | Update auth types to use IAM types | `refactor(frontend): update auth types to IAM type definitions` | `frontend/src/types/auth.types.ts` |
| 6.13 | Add 2FA setup/verify pages (new capability) | `feat(frontend): add 2FA setup and verification pages` | New: `frontend/src/pages/auth/TwoFactorPage.tsx` |
| 6.14 | Add password reset flow (new capability) | `feat(frontend): add password reset page` | New: `frontend/src/pages/auth/PasswordResetPage.tsx` |
| 6.15 | End-to-end testing of all frontend auth flows | `test(frontend): verify all auth flows end-to-end` | Manual testing |

**Exit Criteria**: Frontend auth and permissions fully on IAM React. 2FA and password reset available. All flows tested.

---

## Sprint 7: Cleanup & Hardening

**Goal**: Remove all old auth/permission code. Harden the integration.

| # | Task | Commit Message | Files Changed |
|---|------|---------------|---------------|
| 7.1 | Delete `security/JwtTokenProvider.kt` | `chore(cleanup): remove old JwtTokenProvider` | Delete file |
| 7.2 | Delete `security/JwtAuthFilter.kt` | `chore(cleanup): remove old JwtAuthFilter` | Delete file |
| 7.3 | Delete `security/CustomUserDetails.kt` and `CustomUserDetailsService.kt` | `chore(cleanup): remove old CustomUserDetails classes` | Delete 2 files |
| 7.4 | Delete `config/SecurityConfig.kt` | `chore(cleanup): remove old SecurityConfig` | Delete file |
| 7.5 | Delete `config/RateLimitFilter.kt` | `chore(cleanup): remove old RateLimitFilter` | Delete file |
| 7.6 | Delete `tenant/TenantFilter.kt` | `chore(cleanup): remove old TenantFilter` | Delete file |
| 7.7 | Delete `service/AuthService.kt` and `service/GoogleAuthService.kt` | `chore(cleanup): remove old auth services` | Delete 2 files |
| 7.8 | Delete `permission/PermissionRegistry.kt` and `PermissionRegistryValidator.kt` | `chore(cleanup): remove old PermissionRegistry` | Delete 2 files |
| 7.9 | Delete `service/StaffPermissionService.kt` and `service/PermissionMetadataService.kt` | `chore(cleanup): remove old permission services` | Delete 2 files |
| 7.10 | Delete `controller/PermissionController.kt` (IAM management endpoints replace it) | `chore(cleanup): remove old PermissionController` | Delete file |
| 7.11 | Deprecate `entity/StaffGroup.kt` and `service/StaffGroupService.kt` (keep for reference) | `chore(cleanup): deprecate StaffGroup entity and service` | Add `@Deprecated` annotations |
| 7.12 | Delete frontend `stores/auth.store.ts` | `chore(cleanup): remove old auth store` | Delete file |
| 7.13 | Delete frontend `providers/PermissionProvider.tsx` | `chore(cleanup): remove old PermissionProvider` | Delete file |
| 7.14 | Delete frontend `routes/PermissionRoute.tsx` and `OwnerRoute.tsx` | `chore(cleanup): remove old route guards` | Delete 2 files |
| 7.15 | Delete frontend `api/auth.api.ts` and `hooks/useAuth.ts` | `chore(cleanup): remove old auth API and hooks` | Delete 2 files |
| 7.16 | Delete frontend `types/permissions.types.ts` | `chore(cleanup): remove old permission types` | Delete file |
| 7.17 | Update `docs/architecture/auth-and-permissions.md` to reflect IAM integration | `docs: update auth architecture docs for IAM plugin` | `docs/architecture/auth-and-permissions.md` |
| 7.18 | Update `CLAUDE.md` with IAM integration conventions | `docs: update CLAUDE.md with IAM conventions` | `CLAUDE.md` |
| 7.19 | Run full build + integration test suite | `test: verify full build after IAM migration cleanup` | CI pipeline |
| 7.20 | Update deployment docs with Redis requirement | `docs: update deployment guide with Redis infrastructure` | `docs/operations/deployment.md` |

**Exit Criteria**: No old auth/permission code remains. Build clean. Tests pass. Docs updated.

---

## Sprint Summary

| Sprint | Duration | Focus | Key Risk |
|--------|----------|-------|----------|
| 1 | 3-4 days | Infrastructure + plugin bootstrap | Flyway conflicts |
| 2 | 3-4 days | SPI extension beans | OTP provider correctness |
| 3 | 4-5 days | Data migration | User data mapping |
| 4 | 4-5 days | Backend auth cutover | Auth flow regressions |
| 5 | 4-5 days | Backend permission cutover | Permission mapping gaps |
| 6 | 5-7 days | Frontend migration | UI regressions |
| 7 | 3-4 days | Cleanup + hardening | Missing references to deleted code |

**Total**: ~26-34 working days (~5-7 weeks)

---

## Rollback Strategy

Each sprint is independently revertable:

- **Sprint 1**: Remove Redis + IAM deps from compose/gradle
- **Sprint 2**: Delete SPI beans (no code depends on them yet)
- **Sprint 3**: Drop IAM migration tables, remove seeders
- **Sprint 4**: Re-enable old SecurityConfig/JwtAuthFilter/TenantFilter
- **Sprint 5**: Revert `@RequiresPermission` back to `@PreAuthorize`
- **Sprint 6**: Revert frontend to old auth.store + PermissionProvider
- **Sprint 7**: N/A (cleanup — only run after full validation)

The critical point of no return is **after Sprint 7** (old code deleted). Before that, reverting is straightforward.
