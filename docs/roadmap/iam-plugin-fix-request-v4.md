# IAM Plugin Fix Request v4 — Tenant & User Provider SPI

**Date**: 2026-03-28
**Plugin Version**: `dev.mpofusindie:iam-spring-boot-starter:1.2.2`
**Blocker For**: Clean IAM integration for any host app with existing tenants/users
**Priority**: P0
**Publish As**: v1.2.3

---

## Problem

IAM v1.2.2 maintains its own `iam_tenants` and `iam_users` tables, completely separate from the host app's `tenants` and `users` tables. When a host app creates a tenant or user, it must also manually insert rows into IAM's tables via native SQL — otherwise IAM's auth service can't find them.

This creates:
- **Data duplication** — tenant name, slug, and user email exist in both sets of tables
- **Sync fragility** — every user/tenant creation path (signup, invite, OAuth) must remember to sync. Miss one and auth breaks.
- **Update drift** — if the host app updates a tenant name or deactivates a user, IAM's copy is stale
- **Native SQL hacks** — host apps bypass JPA to insert into IAM tables, losing validation and audit

### Current Workaround (RepayIntel)

```kotlin
// In TenantService.signup() — native SQL hack
entityManager.createNativeQuery("""
    INSERT INTO iam_tenants (id, name, slug, is_active, version, created_at, updated_at)
    VALUES (:id, :name, :slug, true, 0, now(), now())
    ON CONFLICT (id) DO NOTHING
""").setParameter("id", savedTenant.id)...executeUpdate()

entityManager.createNativeQuery("""
    INSERT INTO iam_users (id, tenant_id, email, first_name, last_name, ...)
    VALUES (:id, :tenantId, :email, ...)
    ON CONFLICT (tenant_id, email) DO NOTHING
""").setParameter(...)...executeUpdate()
```

This must be duplicated in every code path that creates tenants or users. It's error-prone and couples the host app to IAM's internal schema.

---

## Root Cause

IAM assumes it is the **source of truth** for tenants and users. Its `AuthService.login()` calls `tenantRepository.findBySlug()` against `iam_tenants`, and its JWT filter looks up users in `iam_users`. But in any real host app, tenants and users already exist in the host app's own tables — IAM is a **consumer** of that data, not the owner.

---

## Proposed Fix: Tenant & User Provider SPIs

Add two SPI interfaces that let host apps bridge their existing tenant/user data to IAM's auth flow — **without maintaining duplicate tables**.

### 1. IamTenantProvider

```kotlin
/**
 * SPI for resolving tenants from the host app's data source.
 *
 * When implemented, IAM's AuthService uses this instead of its own
 * TenantRepository. The host app is the source of truth for tenants.
 *
 * If no bean is registered, IAM falls back to its own iam_tenants table.
 */
interface IamTenantProvider {
    fun findBySlug(slug: String): IamTenantView?
    fun findById(id: UUID): IamTenantView?
}

/**
 * Minimal tenant view that IAM needs for auth. Host apps map their
 * tenant entity to this interface — only auth-relevant fields exposed.
 */
interface IamTenantView {
    val id: UUID
    val name: String
    val slug: String
    val isActive: Boolean
}
```

**Usage in host app:**
```kotlin
@Component
class RepayIntelTenantProvider(
    private val tenantRepository: TenantRepository
) : IamTenantProvider {

    override fun findBySlug(slug: String): IamTenantView? {
        val tenant = tenantRepository.findBySlug(slug) ?: return null
        return object : IamTenantView {
            override val id = tenant.id!!
            override val name = tenant.name ?: ""
            override val slug = tenant.slug ?: ""
            override val isActive = tenant.status?.name == "ACTIVE"
        }
    }

    override fun findById(id: UUID): IamTenantView? {
        val tenant = tenantRepository.findById(id).orElse(null) ?: return null
        return object : IamTenantView {
            override val id = tenant.id!!
            override val name = tenant.name ?: ""
            override val slug = tenant.slug ?: ""
            override val isActive = tenant.status?.name == "ACTIVE"
        }
    }
}
```

**Changes in IAM's AuthService:**
```kotlin
// Before
val tenant = tenantRepository.findBySlug(slug)
    ?: throw EntityNotFoundException("Tenant", slug)

// After
val tenant = tenantProvider?.findBySlug(slug)?.toInternal()
    ?: tenantRepository.findBySlug(slug)
    ?: throw EntityNotFoundException("Tenant", slug)
```

### 2. IamUserProvider

```kotlin
/**
 * SPI for resolving users from the host app's data source.
 *
 * When implemented, IAM's JwtAuthenticationFilter and AuthService
 * use this to look up users. The host app is the source of truth.
 */
interface IamUserProvider {
    fun findByTenantIdAndEmail(tenantId: UUID, email: String): IamUserView?
    fun findById(id: UUID): IamUserView?
}

interface IamUserView {
    val id: UUID
    val tenantId: UUID
    val email: String
    val firstName: String?
    val lastName: String?
    val isActive: Boolean
    val passwordHash: String?
    val twoFactorEnabled: Boolean
    val totpSecret: String?
    val externalId: String?
}
```

**Usage in host app:**
```kotlin
@Component
class RepayIntelUserProvider(
    private val userRepository: UserRepository
) : IamUserProvider {

    override fun findByTenantIdAndEmail(tenantId: UUID, email: String): IamUserView? {
        val user = userRepository.findByEmailAndTenantId(email, tenantId) ?: return null
        return user.toIamView()
    }

    override fun findById(id: UUID): IamUserView? {
        return userRepository.findById(id).orElse(null)?.toIamView()
    }

    private fun User.toIamView() = object : IamUserView {
        override val id = this@toIamView.id!!
        override val tenantId = this@toIamView.tenantId!!
        override val email = this@toIamView.email ?: ""
        override val firstName = this@toIamView.firstName
        override val lastName = this@toIamView.lastName
        override val isActive = this@toIamView.isActive
        override val passwordHash = null  // Passwordless
        override val twoFactorEnabled = this@toIamView.is2faEnabled
        override val totpSecret = this@toIamView.totpSecret
        override val externalId = this@toIamView.externalId
    }
}
```

---

## What Changes in IAM

### AuthService.login()

```kotlin
// Current: queries iam_tenants directly
val tenant = tenantRepository.findBySlug(slug)

// New: try SPI first, fall back to iam_tenants
val tenant = tenantProvider?.findBySlug(slug)?.let { view ->
    // Convert IamTenantView to internal Tenant model for downstream use
    Tenant(id = view.id, name = view.name, slug = view.slug, isActive = view.isActive)
} ?: tenantRepository.findBySlug(slug)
```

### JwtAuthenticationFilter

```kotlin
// Current: queries iam_users for JWT validation
val user = userRepository.findById(userId)

// New: try SPI first
val user = userProvider?.findById(userId)?.toInternal()
    ?: userRepository.findById(userId)
```

### AuthenticationProvider routing

```kotlin
// The OtpAuthenticationProvider already receives a Tenant object
// If the Tenant came from the SPI (host app's table), it works transparently
val user = authProvider.authenticate(request, tenant)
```

### Token generation

```kotlin
// JwtTokenService.generateAccessToken needs a User object
// If user came from SPI, convert IamUserView → internal User for token generation
// Only id, email, tenantId, roles are needed for JWT claims
```

---

## Files to Change in IAM

| File | Change |
|------|--------|
| `spi/IamTenantProvider.kt` | New SPI interface + IamTenantView |
| `spi/IamUserProvider.kt` | New SPI interface + IamUserView |
| `service/AuthService.kt` | Use SPI before falling back to repository |
| `security/JwtAuthenticationFilter.kt` | Use SPI for user lookup |
| `service/TokenIssuanceService.kt` | Accept IamUserView for token generation |
| `security/JwtTokenService.kt` | Accept IamUserView or add overload |
| `IamAutoConfiguration.kt` | Wire optional SPI beans |

**Effort**: ~2-3 hours

---

## Behavior

| Scenario | SPI Registered | Behavior |
|----------|---------------|----------|
| Host app has own tenants/users | Yes | IAM reads from host app tables via SPI. `iam_tenants`/`iam_users` tables unused. |
| Standalone IAM (no host app data) | No | IAM uses its own `iam_tenants`/`iam_users` tables (current behavior, unchanged). |
| Migration period | Yes | SPI resolves existing users. New users created via IAM management API go to `iam_users`. |

---

## What RepayIntel Gets After This Fix

1. **Remove native SQL hacks** from TenantService — no more manual inserts into `iam_tenants`/`iam_users`
2. **Remove V51 migration** — IAM columns on shared tables no longer needed
3. **Single source of truth** — `tenants` and `users` tables are the only copy
4. **No sync issues** — tenant name changes, user deactivations, etc. are immediately visible to IAM via the SPI
5. **Simpler architecture** — the "two tables for the same concept" problem disappears entirely

---

## Acceptance Criteria

After this fix:

```
1. Host app implements IamTenantProvider + IamUserProvider
2. Host app creates a tenant in its own `tenants` table
3. User calls POST /api/iam/v1/auth/login with tenantSlug from host app's table
4. IAM resolves tenant via SPI (reads from host app's table)
5. IAM authenticates user via SPI (reads from host app's table)
6. IAM issues JWT token
7. No data in iam_tenants or iam_users tables — all from host app
```
