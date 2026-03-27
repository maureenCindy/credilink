# IAM Plugin Migration — Implementation Guide

**Date**: 2026-03-27
**Plugin Version**: `dev.mpofusindie:iam-spring-boot-starter:1.1.8` / `@mpofusindie/iam-react:1.2.0`
**Prerequisite**: [IAM Plugin Adoption Plan](../roadmap/iam-plugin-adoption.md) (approved)
**Status**: Ready for implementation — all P0 plugin blockers resolved in v1.1.8

---

## 1. Migration Strategy

### Principle: Parallel Run, Then Cut Over

We do **not** do a big-bang replacement. Instead:

1. Add the IAM starter alongside existing auth (both coexist)
2. Build all SPI extension beans (OTP provider, claims enricher, notification sender)
3. Migrate data (users, roles, permissions) via Flyway
4. Switch auth endpoints (backend then frontend)
5. Switch permission enforcement
6. Remove old code

At every stage, the app remains functional. If something breaks, we revert one commit — not the whole migration.

### Two User Tables — Linked, Not Merged

RepayIntel keeps its `users` table for domain-specific fields (`lender_id`, `staff_group_id`, `invite_token`, `status_reason`). IAM manages its own `iam_users` table for auth concerns.

The link: RepayIntel's `User.id` is stored as IAM's `User.externalId`. On auth, the `IamJwtClaimsEnricher` looks up the RepayIntel User by `externalId` and adds domain claims to the JWT.

```
IAM User (auth)                RepayIntel User (domain)
┌──────────────────┐          ┌──────────────────────┐
│ id: UUID         │          │ id: UUID             │
│ email            │◄─────────│ email                │
│ externalId ──────┼──────────│ (matches User.id)    │
│ firstName        │          │ lenderId             │
│ lastName         │          │ staffGroupId         │
│ active           │          │ inviteToken          │
│ twoFactorEnabled │          │ status, statusReason │
│ tenant_id        │          │ tenant_id            │
└──────────────────┘          └──────────────────────┘
```

**Why not merge?** IAM's User entity is managed by the plugin (Flyway migrations, internal services). Adding RepayIntel columns to it couples the plugin to the domain. Linking via `externalId` keeps the boundary clean.

---

## 2. Infrastructure Changes

### 2.1 Redis (Required for IAM Permission Caching)

Add to `infra/docker-compose.yml`:

```yaml
  redis:
    image: redis:7-alpine
    container_name: repayintel-redis
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
```

Backend depends_on adds `redis`. Spring config adds:

```yaml
spring:
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: ${REDIS_PORT:6379}
```

### 2.2 Gradle Dependencies

```kotlin
// build.gradle.kts
dependencies {
    // Add IAM starter
    implementation("dev.mpofusindie:iam-spring-boot-starter:1.1.8")

    // Redis for IAM permission caching
    implementation("org.springframework.boot:spring-boot-starter-data-redis")

    // Keep existing dependencies — remove auth-related ones in cleanup phase
}
```

### 2.3 Flyway Migration Coexistence

IAM migrations live at `classpath:db/migration` with prefix `V` (e.g., `V1__create_tenants.sql`). RepayIntel's migrations are also in `classpath:db/migration`.

**Conflict avoidance**: IAM migrations use `V1` through `V19`. RepayIntel's existing migrations likely start at `V1` too.

**Solution**: Configure separate Flyway locations:

```yaml
spring:
  flyway:
    locations:
      - classpath:db/migration          # RepayIntel migrations
      - classpath:db/migration/iam      # IAM migrations (auto-included by starter)
```

If numbering conflicts exist, IAM migrations can be namespaced via `iam.flyway.table-prefix` or by using `V100+` for RepayIntel migrations.

---

## 3. SPI Extension Beans

### 3.1 OTP Authentication Provider

RepayIntel's primary auth method is OTP (passwordless). We implement this as an `IamAuthenticationProvider`:

```kotlin
// com.credilink.iam.OtpAuthenticationProvider
@Component
class OtpAuthenticationProvider(
    private val otpService: OtpService,
    private val userRepository: com.credilink.repository.UserRepository,
    private val iamUserService: dev.mpofusindie.iam.service.UserService
) : IamAuthenticationProvider {

    override val key = "otp"

    override fun supports(request: AuthenticationRequest): Boolean {
        return request.provider == "otp" && request.credentials.containsKey("code")
    }

    override fun authenticate(request: AuthenticationRequest, tenant: Tenant): User {
        val code = request.credentials["code"]
            ?: throw InvalidCredentialsException("OTP code required")

        // Verify OTP using existing RepayIntel service
        val crediUser = userRepository.findByEmailAndTenantId(request.email, tenant.id!!)
            ?: throw InvalidCredentialsException("User not found")

        if (!otpService.verifyOtp(crediUser, code)) {
            throw InvalidCredentialsException("Invalid or expired OTP")
        }

        // Return the IAM User (looked up by externalId = crediUser.id)
        return iamUserService.findByExternalId(crediUser.id.toString(), tenant.id!!)
            ?: throw InvalidCredentialsException("IAM user not found")
    }
}
```

We also need an OTP request endpoint (not part of IAM's auth flow). This stays as a RepayIntel controller:

```kotlin
// POST /api/v1/auth/otp/request — remains a RepayIntel endpoint
@PostMapping("/otp/request")
fun requestOtp(@RequestBody request: OtpRequest): ResponseEntity<ApiResponse<Nothing>> {
    otpService.generateAndSend(request.email, request.tenantId)
    return ResponseEntity.ok(ApiResponse(data = null, message = "OTP sent", status = 200))
}
```

### 3.2 JWT Claims Enricher

Adds RepayIntel domain data to the JWT so controllers don't need extra DB lookups:

```kotlin
@Component
class RepayIntelClaimsEnricher(
    private val userRepository: com.credilink.repository.UserRepository,
    private val tenantRepository: com.credilink.repository.TenantRepository
) : IamJwtClaimsEnricher {

    override fun enrich(claims: MutableMap<String, Any>, user: User, tenant: Tenant) {
        // Look up RepayIntel user by externalId
        val externalId = user.externalId ?: return
        val crediUser = userRepository.findById(UUID.fromString(externalId)).orElse(null) ?: return

        claims["crediUserId"] = crediUser.id.toString()
        claims["crediRole"] = crediUser.role?.name ?: "STAFF"
        crediUser.lenderId?.let { claims["lenderId"] = it.toString() }

        // Add tenant info
        val crediTenant = tenantRepository.findById(tenant.id!!).orElse(null)
        crediTenant?.let {
            claims["subscriptionTier"] = it.subscriptionTier?.name ?: "STARTER"
            claims["onboardingCompleted"] = it.onboardingCompleted ?: false
        }
    }
}
```

### 3.3 Notification Sender

Wires IAM notifications (password reset, 2FA setup) to RepayIntel's existing email service:

```kotlin
@Component
class RepayIntelNotificationSender(
    private val emailService: EmailService
) : IamNotificationSender {

    override fun send(notification: IamNotification) {
        when (notification.channel) {
            NotificationChannel.EMAIL -> {
                emailService.sendGenericEmail(
                    to = notification.to,
                    subject = notification.subject,
                    htmlBody = notification.body
                )
            }
            NotificationChannel.SMS -> {
                // Future: wire to SMS service
                log.warn("SMS notifications not yet implemented")
            }
        }
    }
}
```

### 3.4 Security Customizer

Adds RepayIntel's public endpoints to IAM's security chain:

```kotlin
@Component
class RepayIntelSecurityCustomizer : IamSecurityCustomizer {

    override fun customize(http: HttpSecurity) {
        http.authorizeHttpRequests { auth ->
            auth
                .requestMatchers("/api/v1/auth/otp/request").permitAll()
                .requestMatchers("/api/v1/tenants/signup").permitAll()
                .requestMatchers("/api/v1/users/accept-invite").permitAll()
                .requestMatchers("/api/v1/billing/webhook").permitAll()
                .requestMatchers("/api/v1/contact").permitAll()
                .requestMatchers("/ws/**").permitAll()
        }
    }
}
```

### 3.5 User Lifecycle Listener

Syncs IAM user events back to RepayIntel's domain:

```kotlin
@Component
class RepayIntelUserLifecycleListener(
    private val userRepository: com.credilink.repository.UserRepository
) : IamUserLifecycleListener {

    override fun onUserDeactivated(user: User, tenant: Tenant) {
        val externalId = user.externalId ?: return
        val crediUser = userRepository.findById(UUID.fromString(externalId)).orElse(null) ?: return
        crediUser.isActive = false
        crediUser.status = "Suspended"
        userRepository.save(crediUser)
    }
}
```

---

## 4. Data Migration

### 4.1 User Migration (Flyway)

Create a Flyway migration that copies existing RepayIntel users into IAM's `iam_users` table:

```sql
-- V200__migrate_users_to_iam.sql

-- For each RepayIntel user, create an IAM user with externalId = repayintel user.id
INSERT INTO iam_users (id, tenant_id, email, first_name, last_name, password_hash, active,
                       two_factor_enabled, external_id, created_at, updated_at)
SELECT
    gen_random_uuid(),
    u.tenant_id,
    u.email,
    u.first_name,
    u.last_name,
    '',  -- passwordless; OTP provider doesn't need a password hash
    u.is_active,
    u.is_2fa_enabled,
    u.id::text,  -- Link back to RepayIntel User
    u.created_at,
    u.updated_at
FROM users u
WHERE NOT EXISTS (
    SELECT 1 FROM iam_users iu WHERE iu.email = u.email AND iu.tenant_id = u.tenant_id
);
```

### 4.2 Role Migration

Map RepayIntel's flat roles to IAM roles:

```sql
-- V201__migrate_roles_to_iam.sql

-- Create roles per tenant
INSERT INTO iam_roles (id, tenant_id, name, description, is_system, created_at, updated_at)
SELECT gen_random_uuid(), t.id, 'OWNER', 'Tenant owner with full access', true, NOW(), NOW()
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM iam_roles r WHERE r.tenant_id = t.id AND r.name = 'OWNER');

INSERT INTO iam_roles (id, tenant_id, name, description, is_system, created_at, updated_at)
SELECT gen_random_uuid(), t.id, 'STAFF', 'Staff member with group-based permissions', true, NOW(), NOW()
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM iam_roles r WHERE r.tenant_id = t.id AND r.name = 'STAFF');

INSERT INTO iam_roles (id, tenant_id, name, description, is_system, created_at, updated_at)
SELECT gen_random_uuid(), t.id, 'LENDER', 'Lender with self-service portal access', true, NOW(), NOW()
FROM tenants t
WHERE NOT EXISTS (SELECT 1 FROM iam_roles r WHERE r.tenant_id = t.id AND r.name = 'LENDER');

-- Assign roles to IAM users based on RepayIntel user role
INSERT INTO iam_user_roles (user_id, role_id)
SELECT iu.id, ir.id
FROM users u
JOIN iam_users iu ON iu.external_id = u.id::text AND iu.tenant_id = u.tenant_id
JOIN iam_roles ir ON ir.tenant_id = u.tenant_id AND ir.name = u.role
WHERE NOT EXISTS (
    SELECT 1 FROM iam_user_roles ur WHERE ur.user_id = iu.id AND ur.role_id = ir.id
);
```

### 4.3 Resource & Permission Seeding (Application Startup)

Register RepayIntel's domain resources in IAM at boot time via an `ApplicationReadyEvent` listener:

```kotlin
@Component
class RepayIntelResourceSeeder(
    private val resourceService: ResourceService,
    private val tenantRepository: dev.mpofusindie.iam.repository.TenantRepository
) {
    @EventListener(ApplicationReadyEvent::class)
    @Order(10) // After IAM's own seed (Order 0)
    @Transactional
    fun seed() {
        tenantRepository.findAll().forEach { tenant ->
            registerResource(tenant, "lenders", "Lenders", listOf(
                "View List", "View Profile", "Create", "Edit", "Export",
                "View Documents", "Upload Documents"
            ))
            registerResource(tenant, "loans", "Loans", listOf(
                "View List", "View Detail", "Create", "Edit", "Change Status",
                "Export", "View Documents", "Upload Documents", "Delete Documents"
            ))
            registerResource(tenant, "repayments", "Repayments", listOf(
                "View Schedule", "Record Payment", "Upload Proof", "View Documents", "Export"
            ))
            registerResource(tenant, "payments", "Payments", listOf(
                "View", "Approve", "Reject", "Export"
            ))
            registerResource(tenant, "tasks", "Tasks", listOf(
                "View Own", "View All", "Create", "Mark Complete"
            ))
            registerResource(tenant, "reports", "Reports", listOf(
                "View", "Export CSV", "Export PDF"
            ))
            registerResource(tenant, "analytics", "Analytics", listOf("View"))
            registerResource(tenant, "auditlogs", "Audit Logs", listOf("View"))
        }
    }

    private fun registerResource(tenant: Tenant, code: String, name: String, actions: List<String>) {
        resourceService.registerIfAbsent(tenant.id!!, RegisterResourceRequest(
            code = code,
            displayName = name,
            actionCodes = actions
        ))
    }
}
```

### 4.4 StaffGroup → IAM Group Migration

Map RepayIntel's StaffGroups (with `featureAccess` JSON) to IAM Groups with role-based permissions:

```kotlin
@Component
class StaffGroupMigrator(
    private val staffGroupRepository: com.credilink.repository.StaffGroupRepository,
    private val iamGroupService: dev.mpofusindie.iam.service.GroupService,
    private val iamRoleService: dev.mpofusindie.iam.service.RoleService,
    private val iamPermissionService: dev.mpofusindie.iam.service.PermissionService
) {
    /**
     * Run once during migration. For each StaffGroup:
     * 1. Create an IAM Group
     * 2. Create an IAM Role with matching permissions
     * 3. Assign the role to the group
     * 4. Assign users from the StaffGroup to the IAM Group
     */
    fun migrate(tenantId: UUID) {
        val staffGroups = staffGroupRepository.findByTenantId(tenantId)
        staffGroups.forEach { sg ->
            // Create IAM group
            val group = iamGroupService.create(tenantId, CreateGroupRequest(
                name = sg.name!!,
                description = sg.description
            ))

            // Create IAM role from featureAccess
            val role = iamRoleService.create(tenantId, CreateRoleRequest(
                name = "group_${sg.name!!.lowercase().replace(" ", "_")}",
                description = "Auto-migrated from StaffGroup: ${sg.name}"
            ))

            // Map featureAccess to IAM permissions
            sg.featureAccess?.forEach { (entity, access) ->
                if (access["enabled"] == true) {
                    val actions = (access["actions"] as? List<*>)?.filterIsInstance<String>() ?: emptyList()
                    actions.forEach { action ->
                        iamPermissionService.create(tenantId, CreatePermissionRequest(
                            resourceCode = entity,
                            actionCode = action,
                            effect = PermissionEffect.ALLOW,
                            roleId = role.id
                        ))
                    }
                }
            }

            // Assign role to group
            iamGroupService.assignRole(tenantId, group.id, role.id)
        }
    }
}
```

---

## 5. Backend Controller Migration

### 5.1 Replace @PreAuthorize with @RequiresPermission

**Before (current):**
```kotlin
@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
fun getLenders(@AuthenticationPrincipal user: CustomUserDetails): ResponseEntity<...> {
    staffPermissionService.requireAccess(user, "lenders", "View List")
    // ...
}
```

**After (IAM):**
```kotlin
@RequiresPermission(resource = "lenders", action = "View List")
fun getLenders(): ResponseEntity<...> {
    // Permission enforced by IAM's AOP interceptor
    // Tenant context available via TenantContext.get()
    // ...
}
```

### 5.2 Replace ResponseShaper with @FieldFiltered

**Before:**
```kotlin
val shaper = staffPermissionService.getResponseShaper(user)
return investors.map { shaper.shape(it.toResponse(), "lenders") }
```

**After:**
```kotlin
@FieldFiltered(resource = "lenders")
fun getLenders(): List<LenderResponse> {
    // IAM's FieldFilterAdvice automatically masks fields based on user's permissions
    return investors.map { it.toResponse() }
}
```

### 5.3 Accessing User/Tenant Context

IAM populates `SecurityContext` and `TenantContext` from the JWT. To access:

```kotlin
// Get tenant ID
val tenantId = TenantContext.require()

// Get IAM user details from SecurityContext
val authentication = SecurityContextHolder.getContext().authentication
val iamUser = authentication.principal as IamUserDetails

// Get RepayIntel-specific claims (added by our enricher)
val crediUserId = iamUser.claims["crediUserId"] as? String
val crediRole = iamUser.claims["crediRole"] as? String
```

For convenience, create a helper:

```kotlin
object AuthContext {
    fun tenantId(): UUID = TenantContext.require()
    fun iamUserId(): UUID = /* from SecurityContext */
    fun crediUserId(): UUID = /* from JWT claims */
    fun role(): String = /* from JWT claims */
    fun lenderId(): UUID? = /* from JWT claims */
}
```

---

## 6. Frontend Migration

### 6.1 Install IAM React Library

```bash
pnpm add @mpofusindie/iam-react
```

### 6.2 Replace Auth Store with IAMProvider

**Before:** `auth.store.ts` (Zustand) managing tokens, user, tenant.

**After:** `IAMProvider` wraps the app:

```tsx
// App.tsx
import { IAMProvider } from '@mpofusindie/iam-react'

function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token') || '')

  return (
    <IAMProvider
      config={{
        apiUrl: '/api/iam/v1',
        token,
        refreshMode: 'cookie',
      }}
      onError={(err) => {
        if (err.message.includes('401')) {
          localStorage.removeItem('token')
          setToken('')
        }
      }}
    >
      <RouterProvider router={router} />
    </IAMProvider>
  )
}
```

### 6.3 Replace PermissionProvider with usePermissions

**Before:**
```tsx
const { can, canAccess, isFieldVisible } = useContext(PermissionContext)
```

**After:**
```tsx
import { usePermissions } from '@mpofusindie/iam-react'
const { canDo, canAccess, isFieldVisible } = usePermissions()
```

### 6.4 Replace Gate Components

**Before:**
```tsx
<Can entity="loans" action="Create">
  <CreateButton />
</Can>
```

**After:**
```tsx
import { ActionGuard } from '@mpofusindie/iam-react'
<ActionGuard resource="loans" action="Create">
  <CreateButton />
</ActionGuard>
```

### 6.5 Replace Route Protection

**Before:**
```tsx
<PermissionRoute entity="loans">
  <LoansPage />
</PermissionRoute>
```

**After:**
```tsx
import { ProtectedRoute } from '@mpofusindie/iam-react'
<ProtectedRoute resource="loans">
  <LoansPage />
</ProtectedRoute>
```

### 6.6 Auth API Endpoints

| Current Endpoint | IAM Endpoint | Notes |
|-----------------|--------------|-------|
| `POST /api/v1/auth/otp/request` | `POST /api/v1/auth/otp/request` | **Stays** (RepayIntel endpoint) |
| `POST /api/v1/auth/otp/verify` | `POST /api/iam/v1/auth/login` | Provider=otp, credentials={code} |
| `POST /api/v1/auth/google` | `POST /api/iam/v1/auth/oauth2/google/authorize` | IAM's OAuth2 flow |
| `POST /api/v1/auth/refresh` | `POST /api/iam/v1/auth/refresh` | Cookie-based |
| `POST /api/v1/auth/logout` | `POST /api/iam/v1/auth/logout` | |
| `GET /api/v1/users/me` | `GET /api/iam/v1/me/profile` | |
| `GET /api/v1/users/me/permissions` | `GET /api/iam/v1/me/permissions` | Richer response |

### 6.7 Type Updates

Update `auth.types.ts`:

```typescript
// Old Role type
type Role = 'OWNER' | 'STAFF' | 'LENDER'

// Now comes from IAM — roles are strings, not a fixed enum
// Frontend should check canDo/canAccess instead of checking role directly
```

---

## 7. What Gets Removed (Cleanup Phase)

### Backend Files to Delete

| File | Replaced By |
|------|------------|
| `security/JwtTokenProvider.kt` | IAM JwtTokenService |
| `security/JwtAuthFilter.kt` | IAM JwtAuthenticationFilter |
| `security/CustomUserDetails.kt` | IAM IamUserDetails |
| `security/CustomUserDetailsService.kt` | IAM UserService |
| `tenant/TenantFilter.kt` | IAM TenantContext (set in JWT filter) |
| `config/SecurityConfig.kt` | IAM SecurityConfig + RepayIntelSecurityCustomizer |
| `config/RateLimitFilter.kt` | IAM RateLimitFilter |
| `controller/AuthController.kt` | IAM AuthController (keep OTP request endpoint) |
| `service/AuthService.kt` | IAM AuthService + OtpAuthenticationProvider |
| `service/GoogleAuthService.kt` | IAM OAuth2AuthenticationService |
| `service/OtpService.kt` | **Kept** — used by OtpAuthenticationProvider |
| `permission/PermissionRegistry.kt` | IAM Resources/Actions (DB-driven) |
| `permission/PermissionRegistryValidator.kt` | Removed (IAM validates at startup) |
| `service/StaffPermissionService.kt` | IAM PermissionResolverService |
| `service/PermissionMetadataService.kt` | IAM's `/me/permissions` endpoint |
| `controller/PermissionController.kt` | IAM management endpoints |

### Frontend Files to Delete

| File | Replaced By |
|------|------------|
| `stores/auth.store.ts` | IAMProvider context |
| `api/auth.api.ts` | IAM React hooks |
| `hooks/useAuth.ts` | IAM hooks (useOAuth2, usePasswordReset, etc.) |
| `providers/PermissionProvider.tsx` | `usePermissions` from IAM React |
| `routes/PermissionRoute.tsx` | `ProtectedRoute` from IAM React |
| `routes/OwnerRoute.tsx` | `ProtectedRoute` with role check |
| `types/permissions.types.ts` | Types from `@mpofusindie/iam-react` |

### Backend Files to Keep

| File | Reason |
|------|--------|
| `service/OtpService.kt` | Used by OtpAuthenticationProvider |
| `service/EmailService.kt` | Used by RepayIntelNotificationSender |
| `tenant/TenantContext.kt` | **Evaluate** — may use IAM's TenantContext instead |
| `security/EncryptionConverter.kt` | Domain encryption (bank accounts) — not IAM's concern |
| `tenant/PlanEnforcementService.kt` | Business logic — not IAM's concern |
| `entity/StaffGroup.kt` | **Deprecated** after migration; keep for backward compat during transition |

---

## 8. Configuration (Final State)

### application.yml (Backend)

```yaml
spring:
  profiles:
    include: iam
  datasource:
    url: jdbc:postgresql://${DB_HOST:localhost}:5432/repayintel
    username: ${DB_USER:repayintel}
    password: ${DB_PASSWORD:repayintel}
  data:
    redis:
      host: ${REDIS_HOST:localhost}
      port: ${REDIS_PORT:6379}

iam:
  jwt:
    secret: ${JWT_SECRET:repayintel-dev-secret-key-minimum-256-bits-long-for-hmac}
    access-token-ttl: 15m
    refresh-token-ttl: 7d
    refresh-token-delivery: cookie
    refresh-cookie-same-site: Lax
  auth:
    enabled-providers:
      - password
      - otp
  multi-tenancy:
    enabled: true
    resolution-strategy: jwt
    write-guard-enabled: true
  oauth2:
    enabled: true
    callback-base-url: ${APP_URL:http://localhost:8080}
    frontend-redirect-url: ${FRONTEND_URL:http://localhost:5173}/auth/callback
  two-factor:
    enabled: true
    issuer: RepayIntel
  security:
    cors-allowed-origins:
      - ${FRONTEND_URL:http://localhost:5173}
    additional-permit-all:
      - /api/v1/auth/otp/request
      - /api/v1/tenants/signup
      - /api/v1/users/accept-invite
      - /api/v1/billing/webhook
      - /api/v1/contact
      - /ws/**
  cache:
    permissions-ttl: 5m
  audit:
    enabled: true
    retention-days: 365
```

### docker-compose.yml (Updated)

```yaml
services:
  db:
    image: postgres:16-alpine
    # ... existing config ...

  redis:
    image: redis:7-alpine
    container_name: repayintel-redis
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    # ... existing config ...
    depends_on:
      db:
        condition: service_healthy
      redis:
        condition: service_healthy
    environment:
      # ... existing env vars ...
      REDIS_HOST: redis

  frontend:
    # ... existing config ...

volumes:
  pgdata:
```

---

## 9. Risk Mitigations

| Risk | Mitigation |
|------|-----------|
| Flyway migration numbering conflict | Use V200+ for migration scripts; test with clean DB |
| Existing users lose access during migration | Parallel auth: old JWT filter + IAM filter both active; feature flag to switch |
| Frontend breaks during endpoint changes | Update API client to support both old and new endpoints; toggle via env var |
| StaffGroup permission mapping is lossy | Manually verify each group's mapped permissions; write integration tests |
| Redis downtime blocks auth | Configure IAM to fall back to in-memory cache (`iam.cache.fallback: memory`) |
| Google OAuth redirect URIs change | Register both old (`/api/v1/auth/google`) and new (`/api/iam/v1/auth/oauth2/google/callback`) in Google Console |
| Performance regression (extra DB lookups in enricher) | Cache RepayIntel User lookup in enricher; monitor latency |

---

## 10. Success Criteria

- [ ] All existing auth flows work (OTP login, Google OAuth, token refresh, logout)
- [ ] All permission checks enforced via IAM (no more @PreAuthorize + manual checks)
- [ ] Field-level masking works via IAM (ResponseShaper removed)
- [ ] 2FA available for all users (new capability)
- [ ] Password reset available (new capability)
- [ ] IAM admin UI accessible for permission management
- [ ] No old auth/permission code remains in codebase
- [ ] Build passes, all integration tests green
- [ ] Redis added to dev and production infrastructure
