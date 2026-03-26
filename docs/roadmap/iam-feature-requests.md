# IAM Plugin — Feature Requests

**Date**: 2026-03-26
**Plugin**: `dev.mpofusindie:iam-spring-boot-starter:1.1.0`
**Current Stack**: Kotlin 1.9.22 / Spring Boot 3.2.3 / PostgreSQL / Redis / Flyway

These are **generic IAM features** that make the plugin more capable and extensible for any consumer. No app-specific logic — everything here benefits any Spring Boot app that adopts the plugin.

---

## Guiding Principle

The plugin should be a **reusable IAM starter**, not a monolith. Where behaviour varies between apps (auth method, notification delivery, JWT claims), the plugin exposes an **extension point interface** and auto-detects beans from the host app. The plugin never needs to know about its consumers' business logic.

---

## P0 — Blockers (required before any consumer on Spring Boot 3.4+)

### 1. Spring Boot 3.4.x Compatibility

**Current**: Plugin targets Spring Boot 3.2.3.
**Problem**: Any modern app on 3.3+ or 3.4+ cannot adopt the plugin without version conflicts.

**Required**:

- Upgrade to Spring Boot 3.4.x
- Verify Spring Security filter chain API changes (3.2 -> 3.4)
- Verify JPA/Hibernate 6.4+ compatibility
- Verify Spring Data repository method resolution changes
- Verify auto-configuration conditional annotations still work

---

### 2. Custom Authentication Provider Interface

**Current**: Plugin only supports email/password login. Auth method is hardcoded.
**Problem**: Different apps authenticate differently (password, OTP, SSO, LDAP, biometrics). A plugin that hardcodes one method limits adoption.

**Required**: Expose an extension point so host apps can register custom auth methods.

```kotlin
interface IamAuthenticationProvider {
    /** Unique key for this provider (e.g., "otp", "ldap", "saml") */
    val key: String

    /** Whether this provider can handle the given request */
    fun supports(request: AuthenticationRequest): Boolean

    /** Authenticate and return the user, or throw */
    fun authenticate(request: AuthenticationRequest, tenant: Tenant): User
}
```

**Behaviour**:

- Auto-detect all beans implementing this interface via Spring component scanning
- Route `/auth/authenticate` to the matching provider based on request payload
- The plugin's built-in email/password becomes one such provider (the default)
- Host apps register additional providers (OTP, LDAP, etc.) as Spring beans
- If no provider supports the request, return 400 with clear error

**Config**:

```yaml
iam:
  auth:
    enabled-providers:
      - password   # built-in
      - otp        # registered by host app
```

---

### 3. User Lifecycle Hook Interface

**Current**: Plugin fires Spring events for role/permission changes, but no hooks for user CRUD.
**Problem**: Apps need to react to user creation, updates, and deactivation (send welcome emails, trigger provisioning, clean up resources). The specifics vary per app.

**Required**: Expose lifecycle hooks.

```kotlin
interface IamUserLifecycleListener {
    fun onUserCreated(user: User, tenant: Tenant) {}
    fun onUserUpdated(user: User, tenant: Tenant) {}
    fun onUserDeactivated(user: User, tenant: Tenant) {}
    fun onUserDeleted(user: User, tenant: Tenant) {}
}
```

**Behaviour**:

- Auto-detect all beans implementing this interface
- Call hooks from `UserService` after mutations (post-commit)
- Multiple listeners supported (ordered via Spring `@Order` if needed)
- Exceptions in listeners logged but do not roll back the mutation

---

### 4. Tenant Write Guard (Hibernate Interceptor)

**Current**: Plugin sets tenant context from JWT but has no Hibernate-level write guard.
**Problem**: Any multi-tenant app using shared schema risks cross-tenant writes if a service method forgets to set `tenantId`. This is a data leak in any SaaS, not just one app.

**Required**:

- On save: auto-set `tenantId` from `TenantContext` if entity field is null
- On flush: reject with `IllegalStateException` if entity `tenantId` doesn't match current `TenantContext`
- Only applies to entities that have a `tenantId` field (detected via reflection or marker interface)

**Config**:

```yaml
iam:
  multi-tenancy:
    write-guard-enabled: true  # default: true
```

---

### 5. Configurable Security Filter Chain

**Current**: Plugin's `SecurityConfig` defines the entire filter chain. Only `/api/iam/v1/auth/**` is permitted without auth.
**Problem**: Every host app has endpoints that need custom security rules — webhooks, health checks, public pages. The plugin shouldn't assume it owns the entire chain.

**Required**: Accept additional patterns via configuration and/or a customizer interface.

**Option A — Config-based** (simplest):

```yaml
iam:
  security:
    additional-permit-all:
      - /api/v1/billing/webhook
      - /actuator/health
      - /public/**
```

**Option B — Interface-based** (most flexible):

```kotlin
interface IamSecurityCustomizer {
    fun customize(http: HttpSecurity)
}
```

Auto-detect beans and apply after plugin's default rules. Both options can coexist.

---

### 6. Custom JWT Claims Enricher

**Current**: Plugin JWT includes `sub`, `tid`, `roles`, `type`. No way to add custom claims.
**Problem**: Every app has domain-specific data it wants in the JWT (subscription tier, org name, feature flags, onboarding status). The plugin shouldn't know about these — but should allow them.

**Required**:

```kotlin
interface IamJwtClaimsEnricher {
    fun enrich(claims: MutableMap<String, Any>, user: User, tenant: Tenant)
}
```

**Behaviour**:

- Auto-detect beans implementing this interface
- Merge custom claims at token generation time
- Claims included in access tokens (not refresh tokens — refresh tokens should stay minimal)
- Multiple enrichers supported, called in `@Order` sequence
- Plugin validates no reserved claim names are overwritten (`sub`, `tid`, `roles`, `type`, `exp`, `iat`, `jti`)

---

## P1 — High Priority (needed before production use)

### 7. TOTP / Two-Factor Authentication

**Current**: Not implemented. 2FA is a standard IAM feature expected by any security-conscious app.

**Required**:

- `POST /auth/2fa/setup` — Generate TOTP secret, return QR code URI and backup codes
- `POST /auth/2fa/verify` — Verify TOTP code during login to complete auth
- `POST /auth/2fa/disable` — Disable 2FA (requires current TOTP code for confirmation)
- Login flow change: if `user.twoFactorEnabled`, login returns `{ requires2fa: true, challengeToken: "..." }` instead of JWT tokens. Client then calls `/auth/2fa/verify` with the challenge token + TOTP code to get tokens.
- `user.twoFactorEnabled` boolean flag on user entity
- `user.totpSecret` encrypted at rest (using plugin's existing AES encryption)
- Backup codes: one-time-use recovery codes stored hashed

**Config**:

```yaml
iam:
  2fa:
    enabled: true           # feature flag, default false
    issuer: "MyApp"         # TOTP issuer name shown in authenticator app
    backup-codes-count: 8   # number of backup codes generated
```

---

### 8. Password Reset Flow

**Current**: Placeholder endpoints exist but are not implemented.

**Required**:

- `POST /auth/forgot-password` — Accept email, generate time-limited single-use reset token, send via `IamNotificationSender`
- `POST /auth/reset-password` — Accept token + new password, validate token, update password, invalidate all refresh tokens for the user
- Reset tokens stored in DB with expiry and `used` flag
- Token TTL configurable (default 60 minutes)
- Rate limiting on `/forgot-password` endpoint (prevent email bombing)

**Config**:

```yaml
iam:
  password-reset:
    token-ttl: 60m            # default 60 minutes
    invalidate-sessions: true  # revoke all refresh tokens on reset
```

---

### 9. Refresh Token HttpOnly Cookie Support

**Current**: Plugin returns refresh token in response body only.
**Problem**: Web apps should store refresh tokens in HttpOnly cookies to prevent XSS theft. Mobile/native apps prefer body-based. The plugin should support both.

**Required**:

- `POST /auth/login` and `/auth/refresh` set refresh token as cookie when in cookie mode
- `POST /auth/refresh` reads token from cookie (not body) when in cookie mode
- `POST /auth/logout` clears the cookie
- Cookie attributes: `HttpOnly; Secure; SameSite=Strict; Path=/api/iam/v1/auth`

**Config**:

```yaml
iam:
  jwt:
    refresh-token-delivery: cookie  # options: cookie, body, both
    refresh-cookie-name: iam_refresh_token
    refresh-cookie-same-site: Strict
```

Default: `body` (backwards compatible). Apps opt into `cookie` or `both`.

---

### 10. Notification Delivery Abstraction

**Current**: Plugin has no way to send messages. Password reset and 2FA setup need to send emails.
**Problem**: The plugin needs to send notifications (reset links, 2FA codes) but should NOT own the delivery mechanism. Every app has its own email/SMS provider.

**Required**:

```kotlin
interface IamNotificationSender {
    fun send(notification: IamNotification)
}

data class IamNotification(
    val to: String,
    val channel: NotificationChannel,
    val type: NotificationType,
    val subject: String,
    val body: String,
    val metadata: Map<String, String> = emptyMap()
)

enum class NotificationChannel { EMAIL, SMS }

enum class NotificationType {
    PASSWORD_RESET,
    TWO_FACTOR_SETUP,
    ACCOUNT_DEACTIVATED,
    LOGIN_FROM_NEW_DEVICE
}
```

**Behaviour**:

- Plugin provides a **no-op default** implementation that logs a warning: `"No IamNotificationSender registered — notification not delivered"`
- Host app registers its own bean to wire in their email/SMS provider
- `NotificationType` enum lets the host app template messages per type
- `metadata` map carries context (e.g., `resetUrl`, `totpSecret`) without the plugin dictating format

---

### 11. Batch Token Revocation

**Current**: Plugin revokes tokens one at a time. No bulk operations.
**Problem**: User deactivation, security incidents, and compliance requirements need bulk revocation in any IAM system.

**Required**:

- `DELETE /users/{id}/sessions` — Revoke all refresh tokens for a user
- `DELETE /tenants/{id}/sessions` — Revoke all tokens for a tenant (emergency kill switch)
- Scheduled background cleanup of expired/revoked tokens (prevent table growth)

**Config**:

```yaml
iam:
  tokens:
    cleanup-enabled: true
    cleanup-interval: 1h     # how often the cleanup job runs
    cleanup-retention: 30d   # keep revoked tokens for audit, then delete
```

---

### 12. Reusable Audit Logger

**Current**: Plugin has an `audit_logs` table and logs IAM mutations internally. But the audit service is not exposed as a public bean, and there's no way for host apps to use it for domain-level auditing.
**Problem**: Audit logging is a cross-cutting concern tied to IAM context (who did what, in which tenant). Every SaaS needs it — for compliance, debugging, and customer support. Without a shared audit infrastructure, host apps build their own, duplicating tenant/user resolution and storage.

**Required**:

Expose `IamAuditService` as a public bean host apps can inject:

```kotlin
@Service
class IamAuditService(
    private val auditLogRepository: AuditLogRepository,
    private val tenantContext: TenantContext
) {
    fun log(
        action: String,
        entityType: String,
        entityId: UUID?,
        description: String? = null,
        beforeState: Any? = null,
        afterState: Any? = null
    )
}
```

Declarative auditing via annotation (AOP-based):

```kotlin
@Target(AnnotationTarget.FUNCTION)
@Retention(AnnotationRetention.RUNTIME)
annotation class Audited(
    val action: String,
    val entityType: String,
    val description: String = ""
)

// Usage in host app:
@Audited(action = "CREATE", entityType = "LOAN")
@PostMapping
fun createLoan(@RequestBody request: CreateLoanRequest): ResponseEntity<...>
```

Extension point for custom audit context:

```kotlin
interface IamAuditEnricher {
    fun enrich(auditEntry: MutableMap<String, Any>, request: HttpServletRequest)
}
```

Host apps register beans to add metadata (correlation IDs, IP geolocation, device info) without the plugin knowing about it.

**Audit log entity fields**:

- `id` (UUID)
- `tenantId` (from TenantContext)
- `userId` (from SecurityContext)
- `action` (CREATE, UPDATE, DELETE, LOGIN, LOGOUT, TIER_UPGRADE, etc.)
- `entityType` (USER, ROLE, LOAN, INVESTOR, etc.)
- `entityId` (nullable)
- `description` (nullable, human-readable)
- `beforeState` (JSONB, nullable)
- `afterState` (JSONB, nullable)
- `ipAddress` (from request)
- `userAgent` (from request)
- `metadata` (JSONB, nullable — populated by `IamAuditEnricher`)
- `createdAt` (TIMESTAMPTZ)

**Management endpoint** (already partially exists, formalize):

- `GET /api/iam/v1/audit-logs` — Paginated, filterable by tenant, user, entityType, action, date range
- Read-only — audit logs are immutable

**Config**:

```yaml
iam:
  audit:
    enabled: true
    log-request-body: false    # opt-in: log request payloads (careful with PII)
    retention-days: 365        # how long to keep audit logs
    async: true                # write audit logs asynchronously (default)
```

**What stays in the host app**:

- Deciding which domain actions to audit (via `@Audited` annotation or calling `IamAuditService.log()`)
- Audit export/reporting (CSV, compliance reports)
- Retention policies beyond what the plugin provides

---

## P2 — Medium Priority (can follow after initial adoption)

### 13. Redis-Backed Rate Limiting

**Current**: In-memory `ConcurrentHashMap`. Single-instance only.
**Problem**: Any app running multiple instances needs distributed rate limiting. Without it, each instance has its own counter — effectively multiplying the allowed rate by instance count.

**Required**:

- Redis-backed sliding window counter as an alternative to in-memory
- Memory implementation stays as default for single-instance / development

**Config**:

```yaml
iam:
  rate-limit:
    store: redis    # options: memory (default), redis
```

---

### 14. Multi-Tenancy Resolution Strategies

**Current**: Single-tenant mode only. Tenant resolved from default config.
**Problem**: Different apps resolve tenant differently — JWT claims, HTTP headers, subdomain.

**Required**:

- `jwt` — Extract tenant from JWT `tid` claim (already works for authenticated requests)
- `header` — Read `X-Tenant-ID` header (for service-to-service or pre-auth requests)
- `subdomain` — Extract from `Host` header (e.g., `acme.example.com` -> slug `acme`)

**Config**:

```yaml
iam:
  multi-tenancy:
    enabled: true
    resolution-strategy: jwt    # options: jwt, header, subdomain
    header-name: X-Tenant-ID   # only used when strategy is 'header'
```

---

### 15. OpenAPI Tag Grouping

**Current**: Plugin exposes Swagger at `/swagger-ui.html` with default tags.
**Problem**: When embedded in a host app that has its own Swagger, IAM endpoints should be clearly separated and not collide.

**Required**:

- All IAM endpoints tagged as `IAM - Auth`, `IAM - Users`, `IAM - Roles`, `IAM - Permissions`, `IAM - Resources`, `IAM - Groups`
- Configurable API base path (already `/api/iam/v1` but should be overridable)
- No collision with host app's `/api-docs` or `/swagger-ui` paths

**Config**:

```yaml
iam:
  api:
    base-path: /api/iam/v1
    swagger-group: iam
```

---

## Extension Points Summary

These are the interfaces the plugin should expose. Host apps register implementations as Spring beans — auto-detected, no plugin code changes needed.

| Interface | Purpose | Default |
|-----------|---------|---------|
| `IamAuthenticationProvider` | Register custom auth methods (OTP, LDAP, SAML) | Built-in password provider |
| `IamUserLifecycleListener` | React to user CRUD events (welcome emails, provisioning) | None |
| `IamJwtClaimsEnricher` | Add custom claims to JWT (subscription tier, flags) | None |
| `IamNotificationSender` | Deliver emails/SMS for IAM flows (reset, 2FA) | No-op with warning log |
| `IamSecurityCustomizer` | Add custom security filter rules | None |
| `IamAuditEnricher` | Add custom context to audit entries (correlation IDs, device info) | None |

The plugin also exposes `IamAuditService` as an injectable bean for programmatic audit logging, and `@Audited` as a declarative annotation for controller methods.

All interfaces use default method implementations where possible so consumers only override what they need.

---

## Configuration Summary

All new config under the existing `iam` prefix:

```yaml
iam:
  # Existing
  enabled: true
  jwt:
    secret: ${IAM_JWT_SECRET}
    access-token-ttl: 15m
    refresh-token-ttl: 7d
    # New
    refresh-token-delivery: body          # cookie | body | both
    refresh-cookie-name: iam_refresh_token
    refresh-cookie-same-site: Strict

  # New — auth providers
  auth:
    enabled-providers:
      - password
      # Host app registers others as beans

  # New — 2FA
  2fa:
    enabled: false
    issuer: "MyApp"
    backup-codes-count: 8

  # New — password reset
  password-reset:
    token-ttl: 60m
    invalidate-sessions: true

  # New — token cleanup
  tokens:
    cleanup-enabled: true
    cleanup-interval: 1h
    cleanup-retention: 30d

  # Existing
  multi-tenancy:
    enabled: false
    # New
    write-guard-enabled: true
    resolution-strategy: jwt
    header-name: X-Tenant-ID

  # New — security customization
  security:
    additional-permit-all: []

  # Existing
  rate-limit:
    enabled: true
    # New
    store: memory                         # memory | redis

  # New — audit
  audit:
    enabled: true
    log-request-body: false
    retention-days: 365
    async: true

  # New — API
  api:
    base-path: /api/iam/v1
    swagger-group: iam
```

---

## Priority Roadmap

| # | Feature | Priority | Effort | Dependencies |
|---|---------|----------|--------|--------------|
| 1 | Spring Boot 3.4.x upgrade | P0 | Medium | None |
| 2 | Custom auth provider interface | P0 | Medium | None |
| 3 | User lifecycle hooks | P0 | Small | None |
| 4 | Tenant write guard | P0 | Small | Multi-tenancy code |
| 5 | Security filter chain customizer | P0 | Small | Security config |
| 6 | JWT claims enricher | P0 | Small | JWT service |
| 7 | TOTP 2FA | P1 | Medium | Notification sender (#10) |
| 8 | Password reset | P1 | Medium | Notification sender (#10) |
| 9 | Refresh token HttpOnly cookie | P1 | Small | Auth controller |
| 10 | Notification delivery abstraction | P1 | Small | None |
| 11 | Batch token revocation | P1 | Small | Token repository |
| 12 | Reusable audit logger | P1 | Medium | None |
| 13 | Redis-backed rate limiting | P2 | Medium | Redis config |
| 14 | Multi-tenancy resolution strategies | P2 | Medium | Tenant filter |
| 15 | OpenAPI tag grouping | P2 | Small | SpringDoc config |

**Suggested order**: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 10 -> 12 -> 7 -> 8 -> 9 -> 11 -> 13 -> 14 -> 15

Start with the Spring Boot upgrade (unblocks everything), then the extension point interfaces (P0), then the audit logger and notification abstraction (foundations for 2FA and password reset), then the remaining P1 features, then P2 nice-to-haves.
