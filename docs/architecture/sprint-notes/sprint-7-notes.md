# Sprint 7 Notes — Cleanup & Hardening

**Date**: 2026-03-28
**Branch**: `feat/iam-migration`

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 7.1 | `7f16b1b` | chore(cleanup): remove old auth/permission code replaced by IAM |

---

## Files Deleted (17)

| File | Replaced By |
|------|------------|
| `security/JwtTokenProvider.kt` | IAM JwtTokenService |
| `security/JwtAuthFilter.kt` | IAM JwtAuthenticationFilter |
| `security/CustomUserDetails.kt` | IAM IamUserDetails |
| `security/CustomUserDetailsService.kt` | IAM UserService |
| `config/SecurityConfig.kt` | IAM SecurityConfig + RepayIntelSecurityCustomizer |
| `config/RateLimitFilter.kt` | IAM RateLimitFilter |
| `config/CorsConfig.kt` | IAM CORS config |
| `config/JpaAuditConfig.kt` | IAM JpaAuditingConfig |
| `controller/AuthController.kt` | IAM AuthController + OTP endpoint on TenantController |
| `controller/UserController.kt` | IAM UserController |
| `controller/PermissionController.kt` | IAM permission endpoints |
| `controller/AuditLogController.kt` | IAM audit log endpoints |
| `service/AuthService.kt` | IAM AuthService + OtpAuthenticationProvider |
| `service/GoogleAuthService.kt` | IAM OAuth2AuthenticationService |
| `service/PermissionMetadataService.kt` | IAM PermissionResolverService |
| `service/UserService.kt` | IAM UserService + RepayIntelUserLifecycleListener |
| `tenant/TenantFilter.kt` | IAM TenantContext (set in JWT filter) |

## Files Kept

| File | Reason |
|------|--------|
| `service/OtpService.kt` | Used by OtpAuthenticationProvider SPI |
| `service/EmailService.kt` | Used by RepayIntelNotificationSender SPI |
| `security/EncryptionConverter.kt` | Domain encryption (bank accounts) |
| `permission/PermissionRegistry.kt` | Used by StaffPermissionService for field masking |
| `permission/ResponseShaper.kt` | Field-level data masking (4 controllers) |
| `service/StaffPermissionService.kt` | ResponseShaper factory (field masking only) |
| `tenant/TenantContext.kt` | Kotlin object — not a Spring bean, no conflict |

---

## Net Code Change

- **Deleted**: 1,825 lines across 17 files
- **Added/Modified**: 218 lines across 16 files
- **Net reduction**: ~1,600 lines of auth/permission code removed

---

## Sprint Exit State — Migration Complete

The IAM migration is functionally complete:
- IAM plugin v1.2.2 handles authentication (JWT, OTP, OAuth2, 2FA)
- IAM handles permission resolution (roles, resources, actions)
- All controllers use `AuthContext.current()` (IAM-backed)
- Frontend auth endpoints point to IAM
- IAMProvider wraps the app for permission context
- Old auth code deleted (17 files, ~1,600 lines)
- 28 unit tests passing
- Backend compiles clean, frontend builds clean
