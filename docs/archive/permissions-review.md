# Permission System Redesign — Review & Suggestions

**Document:** `permission-system-redesign.md`  
**Reviewed:** March 2026  
**Context:** RepayIntel — Owner + dynamic staff groups + fixed Investor portal  

---

## Principal Model (Established Context)

Before addressing individual concerns, the following principal hierarchy must be
understood as the foundation for all suggestions in this document:

```
Owner       → Bypasses permission system entirely. Full access to all entities,
              actions, and fields. Exclusive access to Owner-only pages (staff
              group management, system config, audit logs). Not configurable.

Staff User  → Assigned to exactly one staff group. Group defines which entities
              are accessible, which actions per entity, and which field tier
              (none → reference → basic → standard → full) per entity.
              Tier is the ceiling — no per-field overrides.
              No access to Owner-only pages under any configuration.

Investor    → Fixed role. Separate portal. No access to any staff endpoint.
              Not part of this permission system.
```

---

## 🔴 Critical Issues

---

### C-1: Owner is not modeled anywhere in the permission system

**Concern**  
The entire document routes all access decisions through `PermissionRegistry` and
`ResponseShaper`. There is no concept of the Owner principal. `ResponseShaper.FULL_ACCESS`
is built on `emptyMap()` which silently returns `"full"` for every entity via the
dangerous default in `tierFor()` — it is not a true bypass.

This means the Owner is treated as a staff user who happens to have full tier on
everything, rather than a principal who operates outside the permission system
entirely. If the default in `tierFor()` is corrected (see C-2), `FULL_ACCESS` breaks.

**Suggestion**  
Model the Owner as a first-class principal that bypasses `ResponseShaper` entirely.
Introduce a dedicated bypass path at the shaper factory level:

```kotlin
// New constant — explicit bypass, not dependent on tierFor() default
companion object {
    val OWNER_BYPASS = object : ResponseShaper(emptyMap()) {
        override fun shape(entity: String, response: MutableMap<String, Any?>): Map<String, Any?> =
            response // return unmodified — Owner sees everything
        override fun tierFor(entity: String): String = "full"
        override fun canSee(entity: String, minTier: String): Boolean = true
    }
}

// Shaper factory — called at controller/service boundary
fun shaperFor(user: CustomUserDetails): ResponseShaper =
    when (user.role) {
        Role.OWNER    -> ResponseShaper.OWNER_BYPASS
        Role.INVESTOR -> throw AccessDeniedException("Investors use a separate portal")
        else          -> ResponseShaper(user.staffGroup?.fieldVisibility
                            ?: throw IllegalStateException("Staff user has no group assigned"))
    }
```

**Why this matters**  
If `FULL_ACCESS` is ever passed where a staff shaper is expected, or if the
`tierFor()` default is corrected to `"none"`, any code path relying on the
accidental full-access behaviour will silently break. The Owner bypass must be
structurally distinct from the permission system, not an edge case within it.

---

### C-2: `tierFor()` defaults to `"full"` — staff get full access on unconfigured entities

**Concern**  
```kotlin
fun tierFor(entity: String): String =
    visibility.getOrDefault(entity, "full") // ← dangerous default
```
Any staff user whose group has not explicitly configured an entity receives `"full"`
tier on that entity. A newly added entity (e.g. `exchange_rates`) is fully visible
to all staff groups from the moment it is added to the registry, until the Owner
explicitly configures each group's access to it.

**Suggestion**  
Change the default to `"none"`. New entities are invisible to all staff groups
until the Owner grants access. The Owner bypass (C-1) takes a separate code path
so it is unaffected by this change.

```kotlin
fun tierFor(entity: String): String =
    visibility.getOrDefault(entity, "none") // safe default — deny by default
```

Also update `FULL_ACCESS` to use `OWNER_BYPASS` (C-1) so there is no code path
that relies on the `"full"` default.

**Why this matters**  
Deny-by-default is the correct security posture. Accidental exposure of sensitive
fields (bank account numbers, national IDs, tax PINs) due to a missing group
configuration is a data breach. Accidental hiding of a field is a UX issue.
The consequences are not equivalent.

---

### C-3: Owner-only pages have no enforcement mechanism

**Concern**  
Pages such as staff group management, system configuration, and audit logs are
described as Owner-only, but the document provides no mechanism to enforce this.
The frontend route guards described in the document check entity permissions —
they are not equipped to handle routes that are structurally inaccessible to all
staff regardless of their group configuration.

**Suggestion**  
Enforce Owner-only access at two levels, completely separate from the entity
permission system:

**Backend — dedicated annotation, not registry-driven:**
```kotlin
// All Owner-only controllers use @PreAuthorize("hasRole('OWNER')") directly
// This is NOT routed through PermissionRegistry — it is a hardcoded role check

@PreAuthorize("hasRole('OWNER')")
@GetMapping("/staff-groups")
fun listStaffGroups(): ResponseEntity<...>

@PreAuthorize("hasRole('OWNER')")
@GetMapping("/system-config")
fun getSystemConfig(): ResponseEntity<...>
```

**Frontend — a dedicated route guard component:**
```tsx
// OwnerRoute — does not check entity permissions at all
// Redirects unconditionally if user is not Owner
const OwnerRoute = ({ component: Component, ...rest }) => {
    const { user } = useAuth()
    return user.role === 'OWNER'
        ? <Component {...rest} />
        : <Navigate to="/dashboard" replace />
}

// Usage — these routes are never rendered in staff navigation
<OwnerRoute path="/settings/staff-groups" component={StaffGroupEditor} />
<OwnerRoute path="/settings/system-config" component={SystemConfig} />
<OwnerRoute path="/audit-logs" component={AuditLogs} />
```

Owner-only routes must also be excluded from the metadata API response (see D-1).
Staff users should have no knowledge that these routes exist.

---

### C-4: `shape()` mutates its input

**Concern**  
```kotlin
fun shape(entity: String, response: MutableMap<String, Any?>): Map<String, Any?> {
    val def = PermissionRegistry.getEntityDef(entity) ?: return response
    for (field in def.fields) {
        if (!canSee(entity, field.minTier)) {
            response[field.key] = if (field.maskable) MASKED else null // mutates caller's map
        }
    }
    return response
}
```
The method accepts a `MutableMap` and modifies it in place. If the same map object
is referenced by a cache, an audit log snapshot, or a subsequent code path, it
will come back permanently masked. The caller has no indication that their map
has been modified.

**Suggestion**  
Copy before modifying. Return the copy. Make the method signature communicate
that it produces a new map:

```kotlin
fun shape(entity: String, response: Map<String, Any?>): Map<String, Any?> {
    val def = PermissionRegistry.getEntityDef(entity) ?: return response
    val result = response.toMutableMap() // copy — never modify input
    for (field in def.fields) {
        if (!canSee(entity, field.minTier)) {
            result[field.key] = if (field.maskable) MASKED else null
        }
    }
    return result.toMap() // return immutable
}
```

Input type is now `Map` (not `MutableMap`), making it clear at the call site that
the caller's map will not be modified.

---

### C-5: `shapeTyped()` is called but never defined

**Concern**  
The mapper integration examples reference `shaper.shapeTyped("investors", response)`
but only `shape(MutableMap)` is defined in the `ResponseShaper` class. This is a
compiler error. The document skips over how typed DTO shaping is actually
implemented.

**Suggestion**  
Define a typed shaping interface and implement it using either serialisation or
a DTO marker interface. The simplest approach that avoids reflection:

```kotlin
// Marker interface — all response DTOs implement this
interface ShapeableResponse {
    fun toFieldMap(): MutableMap<String, Any?>
    fun fromFieldMap(map: Map<String, Any?>): ShapeableResponse
}

// ResponseShaper gains a typed overload
fun <T : ShapeableResponse> shapeTyped(entity: String, response: T): Map<String, Any?> {
    return shape(entity, response.toFieldMap())
}
```

Alternatively, use Jackson `ObjectMapper` to round-trip through a map — less
boilerplate at the cost of a serialisation step:

```kotlin
fun <T : Any> shapeTyped(entity: String, response: T, mapper: ObjectMapper): Map<String, Any?> {
    @Suppress("UNCHECKED_CAST")
    val asMap = mapper.convertValue(response, Map::class.java) as Map<String, Any?>
    return shape(entity, asMap)
}
```

Pick one approach and document it. The current document leaves this as an
implicit gap that will cause confusion at implementation time.

---

## 🟡 Design Gaps

---

### D-1: Metadata API returns the full registry to all authenticated users

**Concern**  
`GET /api/v1/permissions/metadata` is described as "cached aggressively, same for
all users." But a staff user in a group with no access to `investors` has no
business knowing that `nationalId`, `bankAccountNumber`, and `taxPin` exist as
fields on that entity. Returning the full registry leaks the data model to
users who have no right to see it.

Additionally, Owner-only entities (staff groups, system config) should never
appear in the metadata response for staff users.

**Suggestion**  
Scope the metadata response to the calling user's principal:

```kotlin
@GetMapping("/api/v1/permissions/metadata")
fun getMetadata(@AuthenticationPrincipal user: CustomUserDetails): PermissionMetadata {
    return when (user.role) {
        Role.OWNER -> permissionService.getFullMetadata()       // full registry
        Role.INVESTOR -> throw AccessDeniedException()          // wrong portal
        else -> permissionService.getScopedMetadata(            // filtered to group
            user.staffGroup?.fieldVisibility ?: emptyMap()
        )
    }
}

// Scoped metadata — only entities and fields accessible to this group
fun getScopedMetadata(visibility: Map<String, String>): PermissionMetadata {
    val scopedEntities = PermissionRegistry.ENTITIES
        .filter { (key, _) -> visibility.getOrDefault(key, "none") != "none" }
        .mapValues { (key, def) ->
            val tier = visibility.getOrDefault(key, "none")
            def.copy(fields = PermissionRegistry.getFieldsForTier(key, tier))
        }
    return PermissionMetadata(tiers = PermissionRegistry.TIER_ORDER, entities = scopedEntities)
}
```

Owner-only routes and their associated entities (e.g. `staffGroups`, `systemConfig`)
are defined separately from `PermissionRegistry.ENTITIES` and never included in
scoped metadata responses.

---

### D-2: Investor role is completely absent from the model

**Concern**  
The RepayIntel PRD defines Investor as a fixed role with their own self-service
portal. This document makes no mention of how Investor users are handled. If an
Investor somehow presents a valid JWT to a staff endpoint, the current design has
no explicit rejection — they would be treated as a staff user with no group,
likely causing a `NullPointerException` when `user.staffGroup` is accessed.

**Suggestion**  
Add an explicit Investor guard at the authentication filter level. Investor users
must be rejected before reaching any staff endpoint:

```kotlin
// Security config — Investor role blocked from all /api/v1/* staff endpoints
http.authorizeHttpRequests {
    it.requestMatchers("/api/v1/investor/**").hasRole("INVESTOR")
    it.requestMatchers("/api/v1/**").not().hasRole("INVESTOR") // block from staff API
}

// Also in shaperFor() — belt and suspenders
fun shaperFor(user: CustomUserDetails): ResponseShaper =
    when (user.role) {
        Role.OWNER    -> ResponseShaper.OWNER_BYPASS
        Role.INVESTOR -> throw AccessDeniedException("Investors must use the investor portal")
        else          -> ResponseShaper(user.staffGroup?.fieldVisibility
                            ?: throw IllegalStateException("Staff user ${user.id} has no group"))
    }
```

The Investor portal endpoints (`/api/v1/investor/**`) operate under their own
controller layer with fixed, non-configurable access — consistent with the PRD's
description of a read-only self-service portal.

---

### D-3: Cross-entity field visibility is unresolved before Phase 2

**Concern**  
The document lists as an open question: "Investor name on the loan response uses
the `investors` tier, not the `loans` tier." This is not a future concern — it
affects every loan list and loan detail response from Phase 2 onwards. Without a
decision, `ResponseShaper` will apply the `loans` tier to `investorName`, meaning
a staff user with `loans: standard` but `investors: none` will see investor names
they have no right to see.

**Suggestion**  
Add `sourceEntity` to `FieldDef` now. `ResponseShaper.shape()` uses the source
entity's tier when evaluating that field:

```kotlin
data class FieldDef(
    val key: String,
    val label: String,
    val minTier: String,
    val maskable: Boolean = true,
    val sourceEntity: String? = null, // if set, use this entity's tier for visibility check
)

// In ResponseShaper.shape()
for (field in def.fields) {
    val entityForTierCheck = field.sourceEntity ?: entity
    if (!canSee(entityForTierCheck, field.minTier)) {
        result[field.key] = if (field.maskable) MASKED else null
    }
}

// Registry definition
FieldDef("investorName", "Investor Name", "basic", sourceEntity = "investors")
FieldDef("investorCode", "Investor Code", "reference", sourceEntity = "investors")
```

This is a one-line addition to `FieldDef` and a two-line change to `shape()`.
Deferring it means shipping Phase 2 with a known data leakage path.

---

### D-4: Action keys are magic strings — silent breakage on rename

**Concern**  
```kotlin
ActionDef("View List", "View investor list")
ActionDef("Create", ..., requires = listOf("View Profile")) // magic string
```
Action keys contain spaces and are referenced as raw strings in `requires` lists.
`validateActionDeps()` only validates a user's assigned actions against the
registry — it does not detect a dangling `requires` reference caused by a renamed
key. A rename of `"View Profile"` to `"View Detail"` produces no compiler error,
no runtime error, and no test failure unless there is explicit registry
initialisation validation.

**Suggestion**  
Either use sealed classes per entity, or add a registry self-validation step that
runs at application startup:

```kotlin
// Option A — Sealed class per entity (most type-safe)
sealed class InvestorAction(val key: String) {
    object ViewList    : InvestorAction("view_list")
    object ViewProfile : InvestorAction("view_profile")
    object Create      : InvestorAction("create")
    object Edit        : InvestorAction("edit")
    object Export      : InvestorAction("export")
}

// Option B — Startup validation (lower refactor cost)
// Add to PermissionRegistry or a @PostConstruct bean
fun validateRegistryIntegrity() {
    for ((entityKey, def) in ENTITIES) {
        val validKeys = def.actions.map { it.key }.toSet()
        for (action in def.actions) {
            for (req in action.requires) {
                check(req in validKeys) {
                    "Registry integrity error: action '${action.key}' in '$entityKey' " +
                    "requires '${req}' which does not exist in this entity's action list"
                }
            }
        }
    }
}
```

Option B is the pragmatic choice if a full sealed class refactor is too disruptive.
The `@PostConstruct` validation means the application will fail to start — loudly —
if a rename creates a dangling dependency.

---

## 🟢 Code Quality

---

### Q-1: No cache invalidation strategy for metadata

**Concern**  
The metadata endpoint is described as "cached aggressively" but there is no
mechanism for a frontend client to detect that its cached metadata is stale after
a deployment that adds or removes fields, actions, or entities from the registry.

**Suggestion**  
Add a `version` field to the metadata response. The frontend stores the version
and compares on next app focus or page load:

```kotlin
// Backend — version derived from registry content hash or deployment timestamp
data class PermissionMetadata(
    val version: String, // e.g. "2026-03-17-001" or SHA of registry content
    val tiers: List<String>,
    val entities: Map<String, EntityMetadata>
)
```

```typescript
// Frontend PermissionProvider
const METADATA_VERSION_KEY = 'credilink_perm_version'

async function fetchMetadataIfStale() {
    const { data } = await api.get('/api/v1/permissions/metadata')
    const cached = localStorage.getItem(METADATA_VERSION_KEY)
    if (cached !== data.version) {
        localStorage.setItem(METADATA_VERSION_KEY, data.version)
        setMetadata(data) // update context
    }
}

// Call on app focus
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') fetchMetadataIfStale()
})
```

This avoids the overhead of fetching metadata on every page load while ensuring
staff users pick up registry changes within one app focus cycle after a deployment.

---

### Q-2: Frontend masked-value check is fragile and scattered

**Concern**  
```tsx
{loan.interestRate && loan.interestRate !== '****' && (
    <span>{loan.interestRate}%</span>
)}
```
This pattern will appear in dozens of components across the codebase. Without a
single utility, different developers will write `!== '****'`, `=== null`,
`!value`, or nothing at all. The inconsistency will lead to masked values being
rendered, or valid falsy values (e.g. `0` for an interest rate) being hidden.

**Suggestion**  
Define a single utility module and enforce its use via a lint rule:

```typescript
// utils/fieldVisibility.ts

export const MASKED_VALUE = '****'

export const isMasked  = (value: unknown): boolean => value === MASKED_VALUE
export const isHidden  = (value: unknown): boolean => value === null || value === undefined
export const isVisible = (value: unknown): boolean => !isMasked(value) && !isHidden(value)

// For rendering — returns null (renders nothing) if masked or hidden
export const visibleOr = (value: unknown, fallback: React.ReactNode = null) =>
    isVisible(value) ? value : fallback
```

```tsx
// Usage — consistent across all components
import { isVisible, isMasked } from '@/utils/fieldVisibility'

{isVisible(loan.interestRate) && <span>{loan.interestRate}%</span>}

// Or for table cells where masked values should show ****
<td>{isMasked(loan.interestRate) ? <MaskedCell /> : loan.interestRate}</td>
```

Also consider having the API return `null` (not `"****"`) for fields that are
**hidden** (tier too low), and `"****"` only for fields that are **masked**
(tier grants awareness but not the value). This gives the frontend a clean
binary: `null` = field does not exist for this user, `"****"` = field exists
but is redacted.

---

## Suggested Revised Component Map

```
Owner
├── Bypasses ResponseShaper entirely (OWNER_BYPASS)
├── Accesses full metadata via GET /api/v1/permissions/metadata
└── Exclusive access to Owner-only routes (@PreAuthorize("hasRole('OWNER')"))
        └── Staff group management
        └── System configuration
        └── Audit logs

Staff User
├── shaperFor(user) → ResponseShaper(group.fieldVisibility)
│       └── tierFor(entity) defaults to "none" (deny by default)
├── Scoped metadata — only accessible entities and fields
└── No access to Owner-only routes (OwnerRoute guard + backend @PreAuthorize)

Investor
├── Rejected at security filter for all /api/v1/* staff endpoints
└── Served by separate /api/v1/investor/* controller (fixed, non-configurable)
```

---

## Issue Reference Table

| ID  | Priority    | Issue                                              | Affected Component             |
|-----|-------------|----------------------------------------------------|-------------------------------|
| C-1 | 🔴 Critical | Owner not modeled — no bypass path                 | ResponseShaper, shaperFor()   |
| C-2 | 🔴 Critical | `tierFor()` defaults to `"full"` — deny-by-default | ResponseShaper                |
| C-3 | 🔴 Critical | Owner-only pages have no enforcement mechanism     | Backend controllers, Frontend |
| C-4 | 🔴 Critical | `shape()` mutates its input                        | ResponseShaper                |
| C-5 | 🔴 Critical | `shapeTyped()` called but never defined            | ResponseShaper, Mappers       |
| D-1 | 🟡 Design   | Metadata API leaks full registry to all users      | PermissionsController         |
| D-2 | 🟡 Design   | Investor role absent — no explicit rejection       | Security config, shaperFor()  |
| D-3 | 🟡 Design   | Cross-entity field visibility unresolved           | FieldDef, ResponseShaper      |
| D-4 | 🟡 Design   | Action keys are magic strings                      | PermissionRegistry            |
| Q-1 | 🟢 Quality  | No cache invalidation on metadata                  | PermissionProvider (frontend) |
| Q-2 | 🟢 Quality  | Masked-value check scattered and fragile           | All page components           |
