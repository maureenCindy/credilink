# Feature Request: Configurable Refresh Token Cookie Path

**Library:** `dev.mpofusindie:iam-spring-boot-starter`  
**Current Version:** 1.3.0  
**Requested By:** RepayIntel  
**Date:** 2026-04-02  
**Priority:** High  

---

## Problem

The IAM library's `RefreshTokenCookieHelper.createCookie()` hardcodes the cookie path to `/api/iam/v1/auth`. Applications that handle their own login flow (e.g. OTP-based authentication) set the refresh token cookie from their own controller with a different path (e.g. `/`).

This creates a mismatch:

| Who sets the cookie | Cookie name | Path |
|---|---|---|
| App's login controller (OTP flow) | `refresh_token` | `/` |
| IAM's `RefreshTokenCookieHelper` | configurable via `refresh-cookie-name` | **hardcoded** `/api/iam/v1/auth` |

When the IAM library refreshes a token and sets a new cookie, the browser now has two cookies with different paths. Subsequent refresh attempts may read the wrong one, causing "No refresh token provided" errors.

## Current Behaviour

```kotlin
// RefreshTokenCookieHelper.createCookie() — path is hardcoded
ResponseCookie.from(iamProperties.jwt.refreshCookieName, refreshToken)
    .httpOnly(true)
    .secure(iamProperties.jwt.refreshCookieSecure)
    .sameSite(iamProperties.jwt.refreshCookieSameSite)
    .path("/api/iam/v1/auth")  // <-- hardcoded
    .maxAge(duration)
    .build()
```

## Requested Changes

### 1. Make cookie path configurable

Add `refresh-cookie-path` to `JwtProperties`:

```yaml
iam:
  jwt:
    refresh-cookie-name: refresh_token
    refresh-cookie-path: /          # NEW — defaults to /api/iam/v1/auth
    refresh-cookie-same-site: Lax
```

```kotlin
// JwtProperties.kt
data class JwtProperties(
    // ... existing fields
    val refreshCookieName: String = "iam_refresh_token",
    val refreshCookiePath: String = "/api/iam/v1/auth",  // configurable
    val refreshCookieSameSite: String = "Lax"
)
```

```kotlin
// RefreshTokenCookieHelper.createCookie()
ResponseCookie.from(iamProperties.jwt.refreshCookieName, refreshToken)
    .httpOnly(true)
    .secure(iamProperties.jwt.refreshCookieSecure)
    .sameSite(iamProperties.jwt.refreshCookieSameSite)
    .path(iamProperties.jwt.refreshCookiePath)  // <-- use configurable path
    .maxAge(duration)
    .build()
```

### 2. Default path should be `/`

The current default `/api/iam/v1/auth` is too restrictive. Most apps need the cookie sent to multiple paths (e.g. the app's own auth endpoints, IAM endpoints). Defaulting to `/` is standard practice and matches how most auth libraries work.

### 3. Also apply to `clearCookie()`

The `clearCookie()` method should use the same configurable path to ensure the browser clears the correct cookie.

## Workaround (Current)

RepayIntel currently works around this by:
1. Setting `iam.jwt.refresh-cookie-name: refresh_token` to match the app's cookie name
2. Setting the app's cookie path to `/` so it covers the IAM refresh endpoint
3. Accepting that on token refresh, the IAM library may set a second cookie with a narrower path

This works but is fragile — two cookies with the same name but different paths can cause unpredictable behaviour.

## Impact

Any application using the IAM library with a custom login flow (OTP, magic link, social auth handled by the app) will hit this issue. The refresh token flow silently breaks after the first token expiry.

## Acceptance Criteria

- [ ] `iam.jwt.refresh-cookie-path` property is configurable via application.yml
- [ ] Default value is `/` (breaking change — document in migration guide)
- [ ] `createCookie()` and `clearCookie()` both use the configured path
- [ ] Existing apps using the default path continue to work (cookie at `/` is a superset)
