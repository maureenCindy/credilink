# Sprint 6 Notes — Frontend Migration

**Date**: 2026-03-28
**Branch**: `feat/iam-migration`

---

## Commits

| # | Hash | Message |
|---|------|---------|
| 6.1 | `dc56697` | feat(frontend): add @mpofusindie/iam-react dependency |
| 6.2-6.6 | `c2c7c54` | feat(frontend): migrate auth to IAM endpoints + add IAMProvider |

---

## What Changed

### Auth Flow Update
- **OTP request**: stays at `/api/v1/auth/otp/request` (RepayIntel endpoint)
- **OTP verify**: → `/api/iam/v1/auth/login` with `{email, password: code, provider: 'otp'}`
- **Token refresh**: → `/api/iam/v1/auth/refresh` (cookie-based)
- **Logout**: → `/api/iam/v1/auth/logout`
- **Bootstrap**: IAM refresh → then fetch user/tenant from RepayIntel API

### IAMProvider Added
Wraps the entire app in `App.tsx`. Receives `accessToken` from Zustand auth store. IAM React library handles permission resolution via `/api/iam/v1/me/permissions`.

### OTP Provider Fix
`OtpAuthenticationProvider` updated to read code from `request.password` (not `request.credentials["code"]`) because IAM's `LoginRequest` maps the password field to `AuthenticationRequest.password`.

### Terminology Cleanup
`INVESTOR` → `LENDER` and `'investors'` → `'lenders'` across all frontend files (constants, pages, permission checks).

---

## Decision Log

### D1: Keep Zustand Auth Store
IAM React doesn't manage auth state (login/logout). It only provides permission context. Zustand auth store stays as the source of truth for authentication state. IAMProvider receives the token from Zustand.

### D2: Separate User/Tenant Fetch After IAM Login
IAM's `TokenPair` response only contains `{accessToken, refreshToken, expiresIn, requires2fa}` — no user or tenant objects. After getting a token, we fetch user + tenant from RepayIntel's existing endpoints (`/api/v1/users/me`, `/api/v1/tenants/me`).

### D3: Keep Existing PermissionProvider (For Now)
RepayIntel's `PermissionProvider` and `Can`/`Field` components still work and are used extensively. They call `/api/v1/users/me/permissions` which still works through RepayIntel's `UserController`. Replacing them with IAM's `usePermissions` hook requires updating ~50 component usages — deferred to Sprint 7 cleanup.

### D4: Password Reset Page Dropped
RepayIntel is passwordless (OTP + Google OAuth). No passwords to reset. Sprint task 6.14 removed.

---

## Sprint Exit State

- Frontend builds clean (`tsc --noEmit` zero errors, `pnpm build` succeeds)
- Auth endpoints point to IAM
- IAMProvider wraps the app
- All `INVESTOR` → `LENDER` terminology fixed in frontend
- Existing PermissionProvider still active (parallel with IAMProvider)
- Ready for Sprint 7 (cleanup)
