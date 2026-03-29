# Feature Request: Scoped RBAC for IAM Spring Boot Starter

**Plugin:** `dev.mpofusindie:iam-spring-boot-starter`
**Requested by:** RepayIntel (credilink)
**Date:** 2026-03-29
**Priority:** High — blocks portfolio-level authorization

---

## Problem Statement

The IAM plugin currently provides **tenant-scoped RBAC** — roles and permissions are evaluated at the tenant level. This works well for single-context applications where all users share the same permission boundaries within a tenant.

RepayIntel requires **sub-tenant scoping** — a single user can hold different roles in different contexts (portfolios) within the same tenant. The current IAM RBAC model cannot express:

> "Jane is Admin in Portfolio A but Viewer in Portfolio B"

Because the JWT only carries tenant-level roles, and permission evaluation has no concept of a contextual scope.

### Current workaround

RepayIntel maintains a separate portfolio-level permission system:
- `portfolio_roles` table with JSONB permissions (resource → actions + field visibility)
- `portfolio_members` table linking users to portfolio roles
- Frontend reads permissions from JSONB; backend has no enforcement layer

This means:
- **No backend authorization** — API endpoints are unprotected beyond authentication
- **Two permission systems** — IAM for auth, custom JSONB for portfolio authorization
- **No audit trail** on permission checks
- **No policy engine** — no time-based, IP-based, or conditional access rules

---

## Proposed Feature: Scoped RBAC

### Core concept: Scope

A **scope** is a named, typed boundary within a tenant. It adds a contextual dimension to role assignments and permission evaluation.

Examples:
- `portfolio:uuid` — a loan portfolio
- `project:uuid` — a project workspace
- `department:uuid` — an organizational unit

Scopes are generic — the IAM plugin doesn't need to know what a "portfolio" is. It just knows that permissions can be narrowed to a scope.

---

### Schema Changes

#### New table: `iam_scopes`

```sql
CREATE TABLE iam_scopes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES iam_tenants(id),
    scope_type VARCHAR(50) NOT NULL,        -- e.g. 'portfolio', 'project'
    external_scope_id VARCHAR(255) NOT NULL, -- app's own ID for the scoped entity
    name VARCHAR(255),                       -- human-readable label
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, scope_type, external_scope_id)
);
```

#### Modified: `iam_user_roles` → add scope

```sql
ALTER TABLE iam_user_roles ADD COLUMN scope_id UUID REFERENCES iam_scopes(id);
-- NULL scope_id = tenant-wide role assignment (backward compatible)
-- Non-null scope_id = role applies only within that scope
```

#### Modified: `iam_permissions` → add scope

```sql
ALTER TABLE iam_permissions ADD COLUMN scope_id UUID REFERENCES iam_scopes(id);
-- NULL = permission applies in all scopes (default)
-- Non-null = permission only applies within that scope
```

#### New table: `iam_field_permissions`

```sql
CREATE TABLE iam_field_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_id UUID NOT NULL REFERENCES iam_roles(id),
    resource VARCHAR(100) NOT NULL,
    field_name VARCHAR(100) NOT NULL,
    visibility_tier VARCHAR(20) NOT NULL DEFAULT 'full',
        -- 'hidden', 'reference', 'basic', 'standard', 'full'
    scope_id UUID REFERENCES iam_scopes(id),
    UNIQUE(role_id, resource, field_name, scope_id)
);
```

---

### JWT Claims Changes

Current JWT:
```json
{
  "tenantId": "abc-123",
  "userId": "user-456",
  "roles": ["STAFF"]
}
```

Proposed JWT (backward compatible — new fields are additive):
```json
{
  "tenantId": "abc-123",
  "userId": "user-456",
  "roles": ["STAFF"],
  "scopedRoles": {
    "portfolio:p1-uuid": ["Admin"],
    "portfolio:p2-uuid": ["Viewer"]
  }
}
```

The `IamJwtClaimsEnricher` SPI should be extended or a new SPI added (`IamScopedRoleProvider`) that the host app implements to resolve scoped roles:

```kotlin
interface IamScopedRoleProvider {
    /**
     * Returns the scoped role assignments for a user.
     * Called during token issuance to populate scopedRoles in JWT.
     */
    fun getScopedRoles(userId: UUID, tenantId: UUID): Map<String, List<String>>
}
```

---

### Permission Evaluation Changes

#### Current evaluation

```kotlin
// Checks tenant-level roles only
@PreAuthorize("hasPermission('loans', 'create')")
fun createLoan(...) { }
```

#### Proposed: scope-aware evaluation

```kotlin
// Checks permission within a specific scope
@PreAuthorize("hasScopedPermission('loans', 'create', #portfolioId)")
fun createLoan(@PathVariable portfolioId: UUID, ...) { }
```

Or via a programmatic API:

```kotlin
@Service
class LoanService(private val iamPermissionEvaluator: IamPermissionEvaluator) {

    fun createLoan(portfolioId: UUID, request: CreateLoanRequest) {
        iamPermissionEvaluator.requirePermission("loans", "create", scopeId = portfolioId)
        // ... proceed
    }
}
```

#### Field-level evaluation

```kotlin
// Returns the visibility tier for a field given the user's scoped role
val tier = iamPermissionEvaluator.getFieldVisibility(
    userId = authContext.userId,
    resource = "loans",
    field = "principalAmount",
    scopeId = portfolioId
)
// tier = "standard" | "hidden" | "full" | etc.
```

Or as a response shaping utility:

```kotlin
// Automatically masks/hides fields based on scoped role permissions
val response = iamResponseShaper.shape(loanResponse, "loans", scopeId = portfolioId)
```

---

### SPI Interfaces Required

#### 1. `IamScopedRoleProvider` (host app implements)

```kotlin
interface IamScopedRoleProvider {
    fun getScopedRoles(userId: UUID, tenantId: UUID): Map<String, List<String>>
}
```

RepayIntel's implementation:
```kotlin
@Component
class RepayIntelScopedRoleProvider(
    private val memberRepo: PortfolioMemberRepository
) : IamScopedRoleProvider {
    override fun getScopedRoles(userId: UUID, tenantId: UUID): Map<String, List<String>> {
        return memberRepo.findByUserId(userId).associate { member ->
            "portfolio:${member.portfolio?.id}" to listOf(member.portfolioRole?.name ?: "Viewer")
        }
    }
}
```

#### 2. `IamScopeResolver` (host app implements)

```kotlin
interface IamScopeResolver {
    /**
     * Extracts the scope from the current request context.
     * For REST APIs, this typically reads a path variable.
     */
    fun resolveScope(request: HttpServletRequest): ScopeContext?
}

data class ScopeContext(
    val scopeType: String,    // "portfolio"
    val scopeId: UUID         // the portfolio UUID
)
```

RepayIntel's implementation:
```kotlin
@Component
class PortfolioScopeResolver : IamScopeResolver {
    private val pattern = Regex("/api/v1/portfolios/([a-f0-9-]+)")

    override fun resolveScope(request: HttpServletRequest): ScopeContext? {
        val match = pattern.find(request.requestURI) ?: return null
        return ScopeContext("portfolio", UUID.fromString(match.groupValues[1]))
    }
}
```

---

### Backward Compatibility

This feature must be **fully backward compatible**:

| Scenario | Behavior |
|---|---|
| App doesn't implement `IamScopedRoleProvider` | No scoped roles in JWT. Evaluation falls back to tenant-level roles only. |
| `@PreAuthorize("hasPermission('loans', 'create')")` (no scope) | Works as before — checks tenant-level roles. |
| `scope_id IS NULL` on user_roles/permissions | Applies tenant-wide (existing behavior). |
| App has no `iam_scopes` rows | Feature is dormant. Zero impact on existing apps. |

---

### Migration Path for Existing Apps

1. App creates scopes via `IamScopeService.createScope(tenantId, "portfolio", portfolioId, "Sample Portfolio")`
2. App assigns scoped roles via `IamScopeService.assignRole(userId, roleId, scopeId)`
3. App swaps `@PreAuthorize("hasPermission(...)")` → `@PreAuthorize("hasScopedPermission(..., #portfolioId)")`
4. App implements `IamScopedRoleProvider` for JWT enrichment

No breaking changes. Apps opt in incrementally.

---

### API Endpoints (Plugin-provided)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/api/iam/v1/scopes` | Create a scope |
| `GET` | `/api/iam/v1/scopes?type=portfolio` | List scopes |
| `POST` | `/api/iam/v1/scopes/{id}/roles` | Assign a role within a scope |
| `DELETE` | `/api/iam/v1/scopes/{id}/roles/{userId}` | Remove scoped role assignment |
| `GET` | `/api/iam/v1/users/{id}/scoped-roles` | Get all scoped roles for a user |
| `PUT` | `/api/iam/v1/roles/{id}/field-permissions` | Set field visibility for a role |
| `GET` | `/api/iam/v1/evaluate` | Evaluate permission (scope-aware) |

---

### What This Unblocks for RepayIntel

1. **Single permission system** — remove custom JSONB permissions, use IAM's RBAC for everything
2. **Backend enforcement** — `@PreAuthorize` on every endpoint with portfolio scope
3. **Field-level masking** — IAM shapes API responses based on scoped role permissions
4. **Audit trail** — IAM logs every permission evaluation with scope context
5. **Future features** — time-based access, delegation, conditional policies — all scope-aware

---

### Estimated Scope

| Component | Effort |
|---|---|
| `iam_scopes` table + CRUD | Small |
| Scoped user-role assignments | Medium |
| Scoped permission evaluation | Medium |
| JWT claims enrichment with scopes | Small |
| `@PreAuthorize` scope-aware variant | Medium |
| Field-level permissions table + evaluation | Medium |
| SPI interfaces (3 new) | Small |
| Documentation | Medium |
| **Total** | **~2-3 weeks** |

---

### Questions for Plugin Maintainer

1. Is there an existing roadmap item for sub-tenant scoping or multi-context RBAC?
2. Would you prefer the scope resolution to happen at the filter level (automatic) or require explicit scope passing in each evaluation call?
3. For field-level permissions — should this be a separate table or embedded in the existing permissions JSONB?
4. Should scoped roles appear in the IAM admin UI, or is API-only management sufficient for v1?

---

*This feature request is based on real production requirements from RepayIntel's portfolio-based multi-user architecture. Happy to discuss further or provide a reference implementation of the SPI interfaces.*
