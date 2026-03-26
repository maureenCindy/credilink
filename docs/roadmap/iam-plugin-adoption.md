# IAM Plugin Review & Adoption Plan for RepayIntel

**Date**: 2026-03-25
**Plugin**: `dev.mpofusindie:iam-spring-boot-starter:1.1.0`
**Source**: `/Users/maureen/workspace/maurren-dev/plugins/iam`
**Docs**: https://iam.mpofusindie.dev/

---

## 1. What the Plugin Is

A Spring Boot starter providing drop-in authentication and authorization. Three modules:

| Module | Purpose |
|--------|---------|
| `iam-core` | Entities, services, JWT, security filters, RBAC engine, permission caching |
| `iam-api` | REST controllers for auth, user/role/permission/resource management |
| `iam-spring-boot-starter` | Auto-configuration for plug-and-play integration |

**Stack**: Kotlin 1.9.22 / Spring Boot 3.2.3 / PostgreSQL / Redis / Flyway (18 migrations)

---

## 2. Plugin Feature Summary

### Authentication
- Email/password login (BCrypt strength 12)
- JWT access tokens (HS256, 15min TTL, configurable)
- Refresh token rotation with DB storage and revocation
- OAuth2/OIDC support (Google, Microsoft, generic OIDC)
- Full authorization code flow with CSRF state validation
- Short-lived IAM auth codes (120s) to prevent token exposure in URLs
- JIT user provisioning on first OAuth2 login
- Configurable rate limiting per auth endpoint

### Authorization
- RBAC with resource/action/field granularity
- Role hierarchy (parent roles with permission inheritance)
- Groups for role aggregation
- DENY-wins conflict resolution
- `@RequiresPermission(resource, action, field)` AOP enforcement
- Field-level visibility and editability control
- Redis-cached permission resolution (5min TTL, configurable)
- Runtime access check endpoint (`POST /me/check-access`)

### Multi-Tenancy
- Shared schema with `tenant_id` discriminator on all entities
- Tenant context via ThreadLocal, set from JWT claims
- Unique constraints scoped to tenant (e.g., email unique per tenant)
- Default tenant seeding on startup

### Management APIs
- Full CRUD for: Users, Roles, Permissions, Resources, Actions, Groups, OAuth2 Providers
- Audit logging on all mutations (entity type, action, old/new values)
- Paginated list endpoints with Spring `Pageable`
- OpenAPI/Swagger documentation

### Infrastructure
- Spring Boot auto-configuration (`@ConditionalOnProperty`)
- Flyway-managed schema (18 migrations)
- Spring events for state changes (roles changed, permissions changed)
- Sealed exception hierarchy with global handler

---

## 3. Feature Comparison: RepayIntel Current vs IAM Plugin

| Capability | RepayIntel Today | IAM Plugin | Gap Owner |
|-----------|----------------|------------|-----------|
| Email/password login | No (passwordless only) | Yes | Plugin adds this |
| OTP/Passwordless auth | Yes (email + SMS) | No | **RepayIntel extension** |
| TOTP 2FA | Yes | No | **Plugin (generic feature)** |
| Google OAuth | Yes (ID token exchange) | Yes (full auth code flow) | Plugin is better |
| Microsoft/OIDC OAuth | No | Yes | Plugin adds this |
| JWT access tokens | Yes (custom) | Yes (formalized) | Equivalent |
| Refresh tokens | HttpOnly cookie + DB | DB with rotation | **Plugin (cookie option)** |
| Multi-tenancy | ThreadLocal + Filter + Interceptor | ThreadLocal + JWT filter | Equivalent |
| Tenant write guard | TenantInterceptor (Hibernate) | Not present | **Plugin (generic safety)** |
| Role-based access | @PreAuthorize + flat roles | @RequiresPermission + hierarchy | Plugin is better |
| Field-level access | ResponseShaper (5-tier) | Built-in field visibility | Plugin is better |
| Permission caching | None | Redis-backed | Plugin is better |
| Groups | StaffGroups (custom) | Groups with role aggregation | Plugin is better |
| Plan enforcement | PlanEnforcementService | Not included | RepayIntel keeps |
| Encryption at rest | AES-256-GCM (bank accounts) | OAuth2 secrets only | RepayIntel keeps |
| Rate limiting | In-memory ConcurrentHashMap | In-memory ConcurrentHashMap | Equivalent |
| Audit logging | Custom AuditService | Built-in on IAM mutations | Plugin is better |
| User invites | Yes (token-based) | No | **RepayIntel extension** |
| Password reset | N/A (passwordless) | Placeholder (not implemented) | **Plugin (generic feature)** |
| Account deactivation | Yes (isActive check in JWT filter) | Yes (isActive check) | Equivalent |
| Spring Boot version | 3.4.3 | 3.2.3 | **Plugin upgrade needed** |

---

## 4. Pluggability Principle

The IAM plugin should remain a **generic, reusable IAM starter** that any Spring Boot app can drop in. Features that are specific to RepayIntel's business logic do NOT belong in the plugin.

The split:
- **Plugin owns**: Generic IAM concerns any app would need (auth, RBAC, tokens, tenancy safety, extensibility interfaces)
- **RepayIntel owns**: Business-specific auth flows and domain logic, implemented via plugin extension points
- **Extension points**: Interfaces the plugin exposes so host apps can plug in custom behaviour without forking

---

## 5. Changes Required in the Plugin

These are **generic IAM features** that make the plugin more capable and extensible for any consumer, not just RepayIntel.

### P0 -- Blockers

#### 5.1 Spring Boot 3.4.x Compatibility
**Why generic**: Any modern Spring Boot app will be on 3.3+ or 3.4+. A plugin stuck on 3.2.3 limits adoption.
**Required**: Upgrade to Spring Boot 3.4.x. Verify:
- Spring Security filter chain API changes (3.2 -> 3.4)
- JPA/Hibernate 6.4+ compatibility
- Spring Data repository method resolution changes
- Auto-configuration conditional annotations

#### 5.2 Custom Authentication Provider Interface
**Why generic**: Different apps authenticate differently (password, OTP, SSO, biometrics). The plugin should not hardcode auth methods — it should allow apps to register their own.
**Required**: Expose an extension point:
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
- Auto-detect all beans implementing this interface
- Route `/auth/login` (or a generic `/auth/authenticate`) to the matching provider based on request payload
- The plugin's built-in email/password becomes one such provider (the default)
- Apps register additional providers (OTP, LDAP, etc.) as Spring beans

#### 5.3 User Lifecycle Hook Interface
**Why generic**: Apps need to react to user creation, invites, deactivation — but the specifics vary. Invites, welcome emails, provisioning are app-level concerns.
**Required**: Expose lifecycle hooks:
```kotlin
interface IamUserLifecycleListener {
    fun onUserCreated(user: User, tenant: Tenant) {}
    fun onUserUpdated(user: User, tenant: Tenant) {}
    fun onUserDeactivated(user: User, tenant: Tenant) {}
    fun onUserDeleted(user: User, tenant: Tenant) {}
}
```
- Auto-detect all beans implementing this interface
- Call hooks from `UserService` after mutations
- This lets RepayIntel implement invite flows, welcome emails, etc. without the plugin knowing about them

#### 5.4 Tenant Write Guard (Hibernate Interceptor)
**Why generic**: Any multi-tenant app using shared schema needs this. A missing `tenant_id` on a write is a data leak in any SaaS, not just RepayIntel.
**Required**:
- On save: auto-set `tenantId` from `TenantContext` if missing
- On flush: reject if entity `tenantId` doesn't match current `TenantContext`
- Configurable: `iam.multi-tenancy.write-guard-enabled: true` (default true)

#### 5.5 Configurable Security Filter Chain
**Why generic**: Every app has endpoints that need custom security rules (webhooks, health checks, public pages). The plugin shouldn't assume it owns the entire filter chain.
**Required**: Accept additional permit-all patterns via configuration:
```yaml
iam:
  security:
    additional-permit-all:
      - /api/v1/billing/webhook
      - /actuator/health
      - /public/**
```
And/or expose a customizer interface:
```kotlin
interface IamSecurityCustomizer {
    fun customize(http: HttpSecurity)
}
```

#### 5.6 Custom JWT Claims Enricher
**Why generic**: Every app has domain-specific data it wants in the JWT (subscription tier, org name, feature flags). The plugin shouldn't know about these — but should allow them.
**Required**:
```kotlin
interface IamJwtClaimsEnricher {
    fun enrich(claims: MutableMap<String, Any>, user: User, tenant: Tenant)
}
```
- Auto-detect beans implementing this interface
- Merge custom claims at token generation time
- Claims are included in both access and refresh tokens

### P1 -- High Priority

#### 5.7 TOTP / Two-Factor Authentication
**Why generic**: 2FA is a standard IAM feature expected by any security-conscious app. Not app-specific.
**Required**:
- `POST /auth/2fa/setup` -- Generate TOTP secret, return QR code URI
- `POST /auth/2fa/verify` -- Verify TOTP code during login
- `POST /auth/2fa/disable` -- Disable 2FA (requires current TOTP code)
- 2FA enforcement: login returns `requires2fa: true` instead of tokens, then client submits TOTP code to complete auth
- `user.twoFactorEnabled` flag on user entity
- TOTP secret encrypted at rest
- Configurable: `iam.2fa.enabled: true` (feature flag)

#### 5.8 Password Reset Flow
**Why generic**: Any app with password auth needs this. Currently a placeholder in the plugin.
**Required**:
- `POST /auth/forgot-password` -- Send reset token to email
- `POST /auth/reset-password` -- Verify token + set new password
- Time-limited single-use tokens (configurable, default 60min)
- Invalidate all refresh tokens on password reset
- Delivery abstraction (same interface as OTP delivery, or a generic `IamNotificationSender`)

#### 5.9 Refresh Token HttpOnly Cookie Support
**Why generic**: Best practice for web apps to prevent XSS token theft. Mobile apps prefer body-based. The plugin should support both.
**Required**:
- Configurable: `iam.jwt.refresh-token-delivery: cookie|body|both` (default: `body` for backwards compatibility)
- Cookie mode: `Set-Cookie: iam_refresh_token=...; HttpOnly; Secure; SameSite=Strict; Path=/api/iam/v1/auth/refresh`
- `POST /auth/refresh` reads from cookie when in cookie mode
- `POST /auth/logout` clears the cookie

#### 5.10 Notification Delivery Abstraction
**Why generic**: The plugin needs to send messages (OTP codes, password reset links, 2FA setup) but should NOT own the delivery mechanism. Every app has its own email/SMS provider.
**Required**:
```kotlin
interface IamNotificationSender {
    fun send(to: String, channel: NotificationChannel, subject: String, body: String)
}

enum class NotificationChannel { EMAIL, SMS }
```
- Plugin provides a no-op default (logs a warning)
- Host app registers its own bean (e.g., RepayIntel wires in Resend/SMTP)
- Used by password reset, 2FA setup instructions, and custom auth providers (OTP)

#### 5.11 Batch Token Revocation
**Why generic**: User deactivation, security incidents, and compliance requirements all need this in any IAM system.
**Required**:
- `DELETE /users/{id}/sessions` -- Revoke all refresh tokens for a user
- `DELETE /tenants/{id}/sessions` -- Revoke all tokens for a tenant (emergency)
- Scheduled cleanup of expired tokens (configurable interval)

### P2 -- Medium Priority (can follow after initial adoption)

#### 5.12 Redis-Backed Rate Limiting
**Why generic**: Any app running multiple instances needs distributed rate limiting.
**Required**:
- Configurable store: `iam.rate-limit.store: memory|redis` (default: `memory`)
- Redis implementation uses sliding window counter
- Memory implementation stays as-is for single-instance deployments

#### 5.13 Multi-Tenancy Resolution Strategies
**Why generic**: Different apps resolve tenant differently (JWT, header, subdomain, path).
**Required**:
- `iam.multi-tenancy.resolution-strategy: jwt|header|subdomain` (default: `jwt`)
- `header`: reads `X-Tenant-ID` header (for service-to-service)
- `subdomain`: extracts from `Host` header (e.g., `acme.example.com` -> `acme`)

#### 5.14 OpenAPI Tag Grouping
**Why generic**: When the plugin is embedded in a host app, IAM endpoints should be clearly separated in Swagger.
**Required**:
- All IAM endpoints tagged with `IAM - Auth`, `IAM - Users`, `IAM - Roles`, etc.
- Configurable API base path: `iam.api.base-path: /api/iam/v1`
- No collision with host app's `/api-docs`

---

## 6. What RepayIntel Implements (Using Plugin Extension Points)

These are **business-specific** and should NOT be in the plugin.

### 6.1 OTP Authentication Provider
RepayIntel registers a custom `IamAuthenticationProvider`:
```kotlin
@Component
class OtpAuthenticationProvider(
    private val otpService: OtpService,  // CrediLink's existing service
    private val notificationSender: IamNotificationSender
) : IamAuthenticationProvider {
    override val key = "otp"
    override fun supports(request: AuthenticationRequest) = request.has("otp")
    override fun authenticate(request: AuthenticationRequest, tenant: Tenant): User {
        // Verify OTP, return user
    }
}
```
- OTP storage, expiry, delivery all owned by RepayIntel
- Plugin just routes the auth request to this provider

### 6.2 User Invite Flow
RepayIntel implements invite logic via the lifecycle hook + its own controller:
```kotlin
@Component
class InviteLifecycleListener(
    private val notificationService: NotificationService
) : IamUserLifecycleListener {
    override fun onUserCreated(user: User, tenant: Tenant) {
        // Send invite email if user was created via invite
    }
}
```
- `POST /api/v1/invites` -- RepayIntel's own endpoint (not IAM's)
- Creates user via IAM's `UserService`, then triggers invite notification
- Invite token generation, validation, acceptance -- all RepayIntel code

### 6.3 JWT Claims Enrichment
RepayIntel adds domain-specific claims:
```kotlin
@Component
class CrediLinkClaimsEnricher(
    private val tenantRepository: TenantRepository
) : IamJwtClaimsEnricher {
    override fun enrich(claims: MutableMap<String, Any>, user: User, tenant: Tenant) {
        val tenantEntity = tenantRepository.findById(tenant.id).orElse(null)
        claims["subscriptionTier"] = tenantEntity?.subscriptionTier?.name ?: "STARTER"
        claims["onboardingCompleted"] = tenantEntity?.onboardingCompleted ?: false
    }
}
```

### 6.4 Notification Delivery
RepayIntel provides the email/SMS sender:
```kotlin
@Component
class CrediLinkNotificationSender(
    private val emailService: EmailService,
    private val smsService: SmsService
) : IamNotificationSender {
    override fun send(to: String, channel: NotificationChannel, subject: String, body: String) {
        when (channel) {
            EMAIL -> emailService.send(to, subject, body)
            SMS -> smsService.send(to, body)
        }
    }
}
```

### 6.5 Plan Enforcement
Stays entirely in RepayIntel. Not an IAM concern.

### 6.6 Domain Encryption
`EncryptionConverter` for bank account fields stays in RepayIntel. Not an IAM concern.

### 6.7 Security Filter Chain Customization
RepayIntel adds its public endpoints via config:
```yaml
iam:
  security:
    additional-permit-all:
      - /api/v1/billing/webhook
      - /actuator/health
```

---

## 7. Integration Architecture

```
                    +------------------+
                    |   Frontend SPA   |
                    +--------+---------+
                             |
                    +--------v---------+
                    |  Spring Security  |
                    |  (IAM Filter Chain |
                    |  + RepayIntel     |
                    |    customizations)|
                    +--------+---------+
                             |
              +--------------+--------------+
              |                             |
    +---------v----------+       +----------v---------+
    |  IAM Plugin APIs   |       | RepayIntel App APIs |
    |  /api/iam/v1/...   |       | /api/v1/...         |
    +--------------------+       +---------------------+
              |                             |
    +---------v----------+       +----------v---------+
    |  IAM Services      |       | RepayIntel Services |
    |  + OtpAuthProvider |       | (loans, investors,  |
    |  + ClaimsEnricher  |       |  payments, tasks,   |
    |  + NotifSender     |       |  invites, billing)  |
    +--------------------+       +---------------------+
              |                             |
              +--------------+--------------+
                             |
                    +--------v---------+
                    |   PostgreSQL     |
                    |  (shared DB,     |
                    |   tenant_id)     |
                    +------------------+
```

### What RepayIntel Keeps
- `PlanEnforcementService` -- subscription tier limits
- `EncryptionConverter` -- AES-256-GCM for sensitive fields
- `BillingService` -- Yoco payment integration
- `NotificationService` -- email/SMS/WebSocket notifications
- All domain services (loans, investors, payments, tasks, documents)
- `AuditService` -- extends to consume IAM events via `@EventListener`
- OTP logic (as a custom `IamAuthenticationProvider`)
- Invite logic (as RepayIntel's own flow using IAM's user management)

### What RepayIntel Removes (after migration)
- `security/JwtTokenProvider.kt`
- `security/JwtAuthFilter.kt`
- `security/CustomUserDetails.kt`
- `tenant/TenantFilter.kt` (replaced by plugin's JWT filter)
- `config/SecurityConfig.kt` (replaced by plugin's, with customizer)
- `permission/StaffPermissionService.kt` (replaced by plugin's RBAC)
- `permission/ResponseShaper.kt` (replaced by plugin's field-level access)
- `controller/AuthController.kt` (replaced by plugin's auth endpoints)

### What RepayIntel Adapts
- Frontend auth store -- point to `/api/iam/v1/auth/*` endpoints
- Frontend permission provider -- consume `/api/iam/v1/me/permissions`
- Registers extension beans: `OtpAuthenticationProvider`, `CrediLinkClaimsEnricher`, `CrediLinkNotificationSender`

---

## 8. Plugin Extension Points Summary

| Interface | Purpose | Registered By |
|-----------|---------|---------------|
| `IamAuthenticationProvider` | Custom auth methods (OTP, LDAP, etc.) | Host app as Spring bean |
| `IamUserLifecycleListener` | React to user CRUD events | Host app as Spring bean |
| `IamJwtClaimsEnricher` | Add custom JWT claims | Host app as Spring bean |
| `IamNotificationSender` | Send emails/SMS for IAM flows | Host app as Spring bean |
| `IamSecurityCustomizer` | Add custom security rules | Host app as Spring bean |
| `iam.security.additional-permit-all` | Public endpoint patterns | YAML config |
| `iam.rate-limit.rules[]` | Per-endpoint rate limits | YAML config |

All interfaces are auto-detected via Spring's bean scanning. No plugin code changes needed to add app-specific behaviour.

---

## 9. Migration Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| Spring Boot 3.2 vs 3.4 incompatibility | High | Upgrade plugin first, test thoroughly |
| User data migration (existing users -> IAM users table) | High | Write Flyway migration to copy/transform |
| Permission model mapping (StaffGroups -> IAM Resources/Roles) | High | Map in a spreadsheet first, then script |
| Flyway migration conflicts (V1-V50 + V1-V18) | Medium | Namespace IAM migrations at V100+ |
| Redis operational overhead | Medium | Add to Docker Compose and Render |
| Frontend endpoint changes | Medium | Update API client base paths |
| OTP working via extension point during transition | Medium | Build and test OtpAuthProvider before switching |
| Dual auth during migration | Medium | Run both systems in parallel, feature flag |

---

## 10. Recommended Adoption Sequence

### Phase 0 -- Plugin Enhancements (before integration)

**Generic plugin work** (benefits all consumers):
1. Upgrade to Spring Boot 3.4.x
2. Add `IamAuthenticationProvider` interface (custom auth methods)
3. Add `IamUserLifecycleListener` interface (user event hooks)
4. Add `IamJwtClaimsEnricher` interface (custom JWT claims)
5. Add `IamNotificationSender` interface (delivery abstraction)
6. Add `IamSecurityCustomizer` + `additional-permit-all` config
7. Add tenant write guard (Hibernate interceptor)
8. Add refresh token HttpOnly cookie support (configurable)
9. Implement TOTP 2FA
10. Implement password reset flow
11. Implement batch token revocation

### Phase 1 -- RepayIntel Extensions (before switching over)
1. Build `OtpAuthenticationProvider` using existing OTP service
2. Build `CrediLinkClaimsEnricher` for subscription tier / onboarding claims
3. Build `CrediLinkNotificationSender` wiring to Resend/SMTP
4. Build invite flow as RepayIntel controller using IAM's user management
5. Test all extensions against plugin locally

### Phase 2 -- Validate (1-2 days)
- Add starter dependency to RepayIntel
- Test Flyway migration coexistence
- Run plugin alongside existing auth (both active)
- Verify no entity/table conflicts

### Phase 3 -- Migrate Auth (3-5 days)
- Replace JWT provider and auth filter with plugin's
- Register OTP auth provider extension
- Register claims enricher
- Migrate users table to IAM users
- Update frontend auth store and API client

### Phase 4 -- Migrate Authorization (3-5 days)
- Define RepayIntel resources in IAM (investors, loans, tasks, etc.)
- Define actions per resource
- Map StaffGroup permissions to IAM roles + permissions
- Replace @PreAuthorize with @RequiresPermission
- Replace ResponseShaper with IAM field-level access
- Update frontend permission provider

### Phase 5 -- Cleanup (1-2 days)
- Remove old auth/permission code
- Remove redundant Flyway migrations (mark as baseline)
- Add Redis to Docker Compose and deployment
- Update documentation

---

## 11. Decision

**Decision**: Adopt `iam-spring-boot-starter` for RepayIntel authentication and authorization

**Status**: Proposed -- pending plugin enhancements (Phase 0)

**Context**: RepayIntel has custom-built auth and permission systems that work but are tightly coupled. The IAM plugin provides a formalized, extensible RBAC model with management APIs, caching, and multi-provider OAuth2. The source is locally owned, giving full control.

**Options considered**:
1. Keep current custom auth -- lowest effort, but permission model doesn't scale
2. Adopt IAM plugin with extension points -- medium effort, clean separation, best long-term
3. Hosted IAM (Auth0/Keycloak) -- highest capability, but external dependency and cost

**Decision rationale**: Option 2. The plugin handles generic IAM; RepayIntel extends it for business-specific needs (OTP, invites, claims). No business logic leaks into the plugin. No IAM logic stays in RepayIntel.

**Key tradeoffs**:
- Gains: Formalized RBAC, management API, permission caching, OAuth2 multi-provider, reduced custom code, clean extensibility
- Costs: Plugin enhancement work upfront, migration effort, Redis dependency

**Revisit if**: Plugin upgrade to Spring Boot 3.4 proves difficult, or a hosted IAM becomes preferable for operational reasons.
