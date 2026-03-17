# Permission System Redesign

## Problem Statement

The current permission system splits authority between frontend and backend in ways that create duplication, fragility, and security gaps:

1. **Field-to-tier mappings are hardcoded in frontend JSX** — every `<FieldGate entity="loans" minTier="standard">` is a hand-written policy decision scattered across dozens of components. Change the policy, and you're hunting through pages.

2. **Action definitions exist in two places** — `StaffPermissionService.FULL_ACCESS` and `StaffGroupEditor.ENTITIES` must stay in sync manually. They will drift.

3. **Backend masks fields, but frontend decides which fields to show** — the API returns `****` for masked values, but the frontend independently decides whether to render a column or section using its own tier check. Two systems, two opinions, neither complete.

4. **No single source of truth** — to answer "what can a Basic-tier staff member see on the investor page?", you need to read the backend mapper, the frontend page component, and the StaffGroupEditor tier config.

---

## Principal Model

All access decisions are grounded in the following hierarchy. This is not configurable — it is structural.

```
Owner       → Bypasses the permission system entirely. Full access to all entities,
              actions, and fields. Exclusive access to Owner-only pages (staff group
              management, system config, audit logs). Not configurable.

Staff User  → Assigned to exactly one staff group. Group defines which entities
              are accessible, which actions per entity, and which field tier
              (none → reference → basic → standard → full) per entity.
              Tier is the ceiling — no per-field overrides.
              No access to Owner-only pages under any configuration.

Investor    → Fixed role. Separate portal (/api/v1/investor/**). No access to any
              staff endpoint. Not part of this permission system.
```

---

## Design Principles

1. **Backend is the authority.** The API decides what data to return and what shape it takes. The frontend renders what it receives.
2. **Deny by default.** Unconfigured entities are invisible to staff. New entities added to the registry require explicit Owner configuration before any staff group can see them.
3. **Owner bypasses, not participates.** The Owner is not a staff user with maximum permissions — the Owner operates outside the permission system entirely via a structurally distinct code path.
4. **Declare once, enforce everywhere.** Field visibility rules, action sets, and tier definitions live in one place (the registry), are served via API, and consumed by both backend response shaping and frontend rendering.
5. **No frontend policy logic.** The frontend never compares tiers or decides visibility. It asks the API "what can I see?" and renders accordingly.
6. **Additive, not breaking.** New entities, fields, and actions are added by updating a single registry. No frontend code changes required for policy changes.

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│                          BACKEND                                  │
│                                                                  │
│  ┌────────────────────────────────────────────────────┐          │
│  │           Permission Registry (Kotlin object)       │          │
│  │                                                    │          │
│  │  Entities → Actions, Field Definitions,            │          │
│  │             Tier→Field mappings,                    │          │
│  │             Action dependencies,                    │          │
│  │             Cross-entity field sources              │          │
│  │                                                    │          │
│  │  @PostConstruct: self-validates on startup          │          │
│  └──────┬──────────────┬──────────────┬───────────────┘          │
│         │              │              │                            │
│         ▼              ▼              ▼                            │
│  ┌────────────┐ ┌────────────┐ ┌──────────────┐                  │
│  │ Controller │ │  Response   │ │ GET /perms/  │                  │
│  │ requireAcc │ │  Shaper    │ │  metadata    │                  │
│  │ (actions)  │ │ (fields)   │ │ (scoped to   │                  │
│  └────────────┘ └─────┬──────┘ │  caller)     │                  │
│                       │        └──────────────┘                  │
│         ┌─────────────┴─────────────┐                            │
│         │      shaperFor(user)      │                            │
│         ├───────────────────────────┤                            │
│         │ OWNER    → OWNER_BYPASS   │  (returns response as-is)  │
│         │ STAFF    → ResponseShaper │  (masks/hides per tier)    │
│         │ INVESTOR → reject         │  (wrong portal)            │
│         │ STAFF    → NO_ACCESS      │  (no group assigned)       │
│         │  (no grp)                 │                            │
│         └───────────────────────────┘                            │
└──────────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌──────────────────────────────────────────────────────────────────┐
│                         FRONTEND                                  │
│                                                                  │
│  ┌────────────────────────────────────────────────────┐          │
│  │   PermissionProvider                                │          │
│  │                                                    │          │
│  │  Fetches:                                          │          │
│  │   1. GET /users/me/permissions (user's grants)     │          │
│  │   2. GET /permissions/metadata (scoped to user)    │          │
│  │                                                    │          │
│  │  Exposes:                                          │          │
│  │   • can(entity, action)                            │          │
│  │   • isFieldVisible(entity, fieldKey)               │          │
│  │   • isOwner                                        │          │
│  │   • metadata (for StaffGroupEditor, Owner only)    │          │
│  │                                                    │          │
│  │  No tier comparison logic. No TIER_ORDER constant. │          │
│  └────────────────────────────────────────────────────┘          │
│                                                                  │
│  Pages render based on:                                          │
│  1. API response shape (null = hidden, **** = masked)            │
│  2. User permissions (can/cannot perform action)                 │
│  3. Field metadata (column visibility in tables)                 │
│  4. Utility functions: isVisible(), isMasked(), isHidden()       │
│                                                                  │
│  Owner-only routes:                                              │
│   <OwnerRoute> guard — does NOT check entity permissions.        │
│   Redirects unconditionally if user.role !== OWNER.              │
└──────────────────────────────────────────────────────────────────┘
```

---

## Component 1: Permission Registry

A single Kotlin object that defines every entity, its actions, fields, tiers, and dependencies. This is the **sole source of truth**. It self-validates at application startup.

```kotlin
object PermissionRegistry {

    data class FieldDef(
        val key: String,              // API response field name, e.g. "email"
        val label: String,            // Human-readable, e.g. "Email Address"
        val minTier: String,          // Minimum tier to see this field: "basic", "standard", etc.
        val maskable: Boolean = true, // true = show "****", false = return null
        val sourceEntity: String? = null, // If set, use this entity's tier for the visibility check
                                          // e.g. investorName on a loan uses sourceEntity = "investors"
    )

    data class ActionDef(
        val key: String,        // e.g. "Create"
        val label: String,      // e.g. "Create Investor"
        val requires: List<String> = emptyList(), // dependency action keys
    )

    data class EntityDef(
        val key: String,        // e.g. "investors"
        val label: String,      // e.g. "Investors"
        val actions: List<ActionDef>,
        val fields: List<FieldDef>,
        val tiers: List<String> = TIER_ORDER,
    )

    val TIER_ORDER = listOf("none", "reference", "basic", "standard", "full")

    val ENTITIES: Map<String, EntityDef> = mapOf(
        "investors" to EntityDef(
            key = "investors",
            label = "Investors",
            actions = listOf(
                ActionDef("View List", "View investor list"),
                ActionDef("View Profile", "View investor profile"),
                ActionDef("Create", "Create investor", requires = listOf("View Profile")),
                ActionDef("Edit", "Edit investor", requires = listOf("View Profile")),
                ActionDef("Export", "Export investor data"),
            ),
            fields = listOf(
                FieldDef("investorCode", "Investor Code", "reference"),
                FieldDef("surname", "Surname", "basic"),
                FieldDef("firstName", "First Name", "basic"),
                FieldDef("email", "Email", "basic"),
                FieldDef("phone", "Phone", "standard"),
                FieldDef("nationalId", "National ID", "full"),
                FieldDef("bankAccountNumber", "Bank Account", "full"),
                FieldDef("taxPin", "Tax PIN", "full"),
            ),
        ),
        "loans" to EntityDef(
            key = "loans",
            label = "Loans",
            actions = listOf(
                ActionDef("View List", "View loan list"),
                ActionDef("View Detail", "View loan details"),
                ActionDef("Create", "Create loan", requires = listOf("View Detail")),
                ActionDef("Edit", "Edit loan", requires = listOf("View Detail")),
                ActionDef("Change Status", "Change loan status"),
                ActionDef("Export", "Export loan data"),
            ),
            fields = listOf(
                FieldDef("loanCode", "Loan Code", "reference"),
                // Cross-entity: uses investor tier, not loan tier
                FieldDef("investorName", "Investor Name", "basic", sourceEntity = "investors"),
                FieldDef("investorCode", "Investor Code", "reference", sourceEntity = "investors"),
                FieldDef("borrowerName", "Borrower Name", "basic"),
                FieldDef("principalAmount", "Principal Amount", "standard"),
                FieldDef("interestRate", "Interest Rate", "standard"),
                FieldDef("proceeds", "Net Proceeds", "full"),
                FieldDef("notes", "Notes", "full"),
            ),
        ),
        // tasks, repayments, payments, reports, agreements, auditlogs ...
    )

    fun getEntityDef(entity: String): EntityDef? = ENTITIES[entity]

    fun getFieldsForTier(entity: String, tier: String): List<FieldDef> {
        val def = ENTITIES[entity] ?: return emptyList()
        val tierIndex = TIER_ORDER.indexOf(tier)
        if (tierIndex < 0) return emptyList()
        return def.fields.filter { TIER_ORDER.indexOf(it.minTier) <= tierIndex }
    }

    fun validateActionDeps(entity: String, actions: List<String>): List<String> {
        val def = ENTITIES[entity] ?: return emptyList()
        val violations = mutableListOf<String>()
        for (action in def.actions) {
            if (action.key in actions) {
                for (req in action.requires) {
                    if (req !in actions) {
                        violations.add("'${action.key}' requires '$req'")
                    }
                }
            }
        }
        return violations
    }

    /**
     * Self-validates the registry at startup.
     * Called via @PostConstruct on a Spring bean.
     * App fails to start if any dependency references a nonexistent action.
     */
    fun validateRegistryIntegrity() {
        for ((entityKey, def) in ENTITIES) {
            val validKeys = def.actions.map { it.key }.toSet()
            for (action in def.actions) {
                for (req in action.requires) {
                    check(req in validKeys) {
                        "Registry integrity error: action '${action.key}' in '$entityKey' " +
                        "requires '$req' which does not exist in this entity's action list"
                    }
                }
            }
            // Validate tier references in fields
            for (field in def.fields) {
                check(field.minTier in TIER_ORDER) {
                    "Registry integrity error: field '${field.key}' in '$entityKey' " +
                    "references tier '${field.minTier}' which is not in TIER_ORDER"
                }
                // Validate sourceEntity references exist
                field.sourceEntity?.let { src ->
                    check(src in ENTITIES) {
                        "Registry integrity error: field '${field.key}' in '$entityKey' " +
                        "references sourceEntity '$src' which does not exist"
                    }
                }
            }
        }
    }
}
```

Startup validation bean:

```kotlin
@Component
class PermissionRegistryValidator {
    @PostConstruct
    fun validate() = PermissionRegistry.validateRegistryIntegrity()
}
```

**What this solves:**
- Single definition of all entities, actions, fields, tiers
- Cross-entity field references (investorName on loans) are explicit via `sourceEntity`
- Action dependency validation is server-enforced
- Startup validation catches dangling references — if the app boots, the registry is consistent
- Adding a new field or action = one place to update

---

## Component 2: Response Shaper

Replaces `FieldMasker`. Uses the registry to automatically shape any response DTO. The Owner is handled via a structural bypass — not via the tier system.

```kotlin
open class ResponseShaper(
    private val visibility: Map<String, String> // entity → tier from user's group
) {
    companion object {
        const val MASKED = "****"

        /**
         * Owner bypass — structurally distinct from the permission system.
         * Returns responses unmodified. Does not rely on tierFor() defaults.
         */
        val OWNER_BYPASS = object : ResponseShaper(emptyMap()) {
            override fun shape(entity: String, response: Map<String, Any?>): Map<String, Any?> =
                response // return unmodified — Owner sees everything
            override fun tierFor(entity: String): String = "full"
            override fun canSee(entity: String, minTier: String): Boolean = true
        }

        /**
         * No-access shaper for staff users without a group assignment.
         * Returns "none" for all entities — user can log in but sees nothing.
         */
        val NO_ACCESS = ResponseShaper(
            PermissionRegistry.ENTITIES.keys.associateWith { "none" }
        )
    }

    /**
     * Returns the user's tier for a given entity.
     * Defaults to "none" — unconfigured entities are invisible to staff.
     */
    open fun tierFor(entity: String): String =
        visibility.getOrDefault(entity, "none")

    open fun canSee(entity: String, minTier: String): Boolean {
        val userTier = tierFor(entity)
        return PermissionRegistry.TIER_ORDER.indexOf(userTier) >=
               PermissionRegistry.TIER_ORDER.indexOf(minTier)
    }

    /**
     * Shapes a response map by masking or nulling fields the user can't see.
     * Produces a new map — never mutates the input.
     */
    open fun shape(entity: String, response: Map<String, Any?>): Map<String, Any?> {
        val def = PermissionRegistry.getEntityDef(entity) ?: return response
        val result = response.toMutableMap()
        for (field in def.fields) {
            val entityForTierCheck = field.sourceEntity ?: entity
            if (!canSee(entityForTierCheck, field.minTier)) {
                result[field.key] = if (field.maskable) MASKED else null
            }
        }
        return result.toMap()
    }

    /**
     * Typed shaping via Jackson. Converts DTO → Map, shapes, returns shaped Map.
     * The controller wraps this in the ApiResponse envelope.
     */
    fun <T : Any> shapeTyped(entity: String, response: T, mapper: ObjectMapper): Map<String, Any?> {
        @Suppress("UNCHECKED_CAST")
        val asMap = mapper.convertValue(response, Map::class.java) as Map<String, Any?>
        return shape(entity, asMap)
    }
}
```

### Shaper factory

Called at the controller or service boundary. Each principal type takes a distinct code path:

```kotlin
fun shaperFor(user: CustomUserDetails): ResponseShaper =
    when (user.role) {
        "OWNER"    -> ResponseShaper.OWNER_BYPASS
        "INVESTOR" -> throw AccessDeniedException("Investors must use the investor portal")
        else       -> {
            // Staff user — look up their group's field visibility
            val group = user.staffGroupId?.let { staffGroupRepository.findById(it).orElse(null) }
            if (group != null) {
                ResponseShaper(group.fieldVisibility)
            } else {
                // Staff user without a group — can log in, sees empty dashboard
                ResponseShaper.NO_ACCESS
            }
        }
    }
```

### Mapper integration

Mappers build full, unmasked responses. Shaping is applied once at the service or controller layer:

```kotlin
// Option A: Service layer shaping
fun getInvestor(id: UUID, tenantId: UUID, shaper: ResponseShaper): Map<String, Any?> {
    val investor = repo.findByIdAndTenantId(id, tenantId)
        ?: throw ResourceNotFoundException("Investor not found")
    val response = investor.toResponse() // full, unmasked DTO
    return shaper.shapeTyped("investors", response, objectMapper)
}

// Option B: Controller layer shaping (keeps service return types as DTOs)
@GetMapping("/{id}")
fun getInvestor(@PathVariable id: UUID, @AuthenticationPrincipal user: CustomUserDetails): ResponseEntity<...> {
    requireAccess(user, "investors", "View Profile")
    val investor = investorService.getInvestor(id, user.tenantId) // returns InvestorResponse
    val shaped = shaperFor(user).shapeTyped("investors", investor, objectMapper)
    return ResponseEntity.ok(ApiResponse(data = shaped, message = "Success", status = 200))
}
```

**Advantage over current approach**: No more manually writing `masker.mask("investors", "basic", surname)` for every field in every mapper. The registry drives it. Mappers stay clean.

---

## Component 3: Metadata API

Serves the permission structure to the frontend. **Scoped to the calling user's principal** — staff users only see entities and fields accessible to their group.

### Endpoint

```
GET /api/v1/permissions/metadata
```

### Response (Owner — full registry)

```json
{
  "version": "2026-03-17-001",
  "tiers": ["none", "reference", "basic", "standard", "full"],
  "entities": {
    "investors": {
      "label": "Investors",
      "actions": [
        { "key": "View List", "label": "View investor list", "requires": [] },
        { "key": "View Profile", "label": "View investor profile", "requires": [] },
        { "key": "Create", "label": "Create investor", "requires": ["View Profile"] },
        { "key": "Edit", "label": "Edit investor", "requires": ["View Profile"] },
        { "key": "Export", "label": "Export investor data", "requires": [] }
      ],
      "fields": [
        { "key": "investorCode", "label": "Investor Code", "minTier": "reference" },
        { "key": "surname", "label": "Surname", "minTier": "basic" },
        { "key": "email", "label": "Email", "minTier": "basic" },
        { "key": "phone", "label": "Phone", "minTier": "standard" },
        { "key": "nationalId", "label": "National ID", "minTier": "full" },
        { "key": "bankAccountNumber", "label": "Bank Account", "minTier": "full" }
      ]
    }
  }
}
```

### Response (Staff — scoped to their group)

A staff user with `investors: basic` sees:

```json
{
  "version": "2026-03-17-001",
  "tiers": ["none", "reference", "basic", "standard", "full"],
  "entities": {
    "investors": {
      "label": "Investors",
      "actions": [...],
      "fields": [
        { "key": "investorCode", "label": "Investor Code", "minTier": "reference" },
        { "key": "surname", "label": "Surname", "minTier": "basic" },
        { "key": "email", "label": "Email", "minTier": "basic" }
      ]
    }
  }
}
```

Fields above their tier (phone, nationalId, bankAccountNumber) are **omitted entirely**. Entities with tier `"none"` are excluded from the response. Staff users have no knowledge of Owner-only routes or entities they can't access.

### Backend implementation

```kotlin
@GetMapping("/api/v1/permissions/metadata")
fun getMetadata(@AuthenticationPrincipal user: CustomUserDetails): ResponseEntity<...> {
    val metadata = when (user.role) {
        "OWNER" -> permissionService.getFullMetadata()
        "INVESTOR" -> throw AccessDeniedException("Investors use a separate portal")
        else -> {
            val visibility = user.staffGroupId
                ?.let { staffGroupRepository.findById(it).orElse(null)?.fieldVisibility }
                ?: emptyMap()
            permissionService.getScopedMetadata(visibility)
        }
    }
    return ResponseEntity.ok(ApiResponse(data = metadata, ...))
}

// Full metadata — Owner only. Returns entire registry.
fun getFullMetadata(): PermissionMetadata {
    return PermissionMetadata(
        version = registryVersion,
        tiers = PermissionRegistry.TIER_ORDER,
        entities = PermissionRegistry.ENTITIES.mapValues { (_, def) -> def.toMetadata() }
    )
}

// Scoped metadata — staff. Only entities with tier > "none", only fields within tier.
fun getScopedMetadata(visibility: Map<String, String>): PermissionMetadata {
    val scopedEntities = PermissionRegistry.ENTITIES
        .filter { (key, _) -> visibility.getOrDefault(key, "none") != "none" }
        .mapValues { (key, def) ->
            val tier = visibility.getOrDefault(key, "none")
            def.copy(fields = PermissionRegistry.getFieldsForTier(key, tier)).toMetadata()
        }
    return PermissionMetadata(
        version = registryVersion,
        tiers = PermissionRegistry.TIER_ORDER,
        entities = scopedEntities
    )
}
```

### Cache invalidation

The `version` field is derived from the registry content (deployment timestamp or hash). The frontend stores the version and compares on app focus:

```typescript
// Frontend — check on tab focus, not on every page load
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    refetchMetadataIfVersionChanged()
  }
})
```

**What this replaces:**
- The hardcoded `ENTITIES` array in `StaffGroupEditor.tsx` (134 lines)
- The hardcoded `TIER_ORDER` in `PermissionProvider.tsx`
- The `FULL_ACCESS` map in `StaffPermissionService.kt`

---

## Component 4: Owner-Only Route Enforcement

Owner-only pages (staff group management, system config, audit logs) are enforced at two levels, **completely separate from the entity permission system**.

### Backend — `@PreAuthorize` directly on controllers

```kotlin
// These controllers do NOT go through PermissionRegistry or requireAccess()
// The role check is hardcoded — it is not configurable

@RestController
@RequestMapping("/api/v1/staff-groups")
@PreAuthorize("hasRole('OWNER')")
class StaffGroupController { ... }

@RestController
@RequestMapping("/api/v1/system-config")
@PreAuthorize("hasRole('OWNER')")
class SystemConfigController { ... }
```

### Frontend — `OwnerRoute` guard

```tsx
// Does NOT check entity permissions — this is a pure role check
function OwnerRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  if (user.role !== 'OWNER') return <Navigate to="/dashboard" replace />
  return <>{children}</>
}

// Usage in router
<Route path="/settings/staff-groups" element={<OwnerRoute><StaffGroupEditor /></OwnerRoute>} />
<Route path="/audit-logs" element={<OwnerRoute><AuditLogs /></OwnerRoute>} />
```

Owner-only routes are also **excluded from the sidebar navigation** for non-Owner users.

---

## Component 5: Investor Guard

The Investor role operates on a completely separate portal (`/api/v1/investor/**`). Investor users must be rejected before reaching any staff endpoint.

### Security config — structural block

```kotlin
http.authorizeHttpRequests {
    it.requestMatchers("/api/v1/investor/**").hasRole("INVESTOR")
    it.requestMatchers("/api/v1/**").hasAnyRole("OWNER", "STAFF") // blocks INVESTOR
}
```

### Belt-and-suspenders in shaperFor()

```kotlin
"INVESTOR" -> throw AccessDeniedException("Investors must use the investor portal")
```

The Investor portal endpoints have their own controller layer with fixed, non-configurable access — consistent with a read-only self-service portal.

---

## Component 6: Frontend Changes

### PermissionProvider (revised)

```typescript
interface PermissionContextValue {
  isLoaded: boolean
  // User's permissions (what they can do)
  can: (entity: string, action: string) => boolean
  canAccess: (entity: string) => boolean
  isOwner: boolean

  // Field metadata (what's visible to this user — derived from scoped metadata)
  visibleFields: (entity: string) => FieldMeta[]
  isFieldVisible: (entity: string, fieldKey: string) => boolean

  // Raw metadata (for StaffGroupEditor — Owner sees full, staff sees scoped)
  metadata: PermissionMetadata | null
}
```

The provider fetches two things on mount:
1. `GET /api/v1/users/me/permissions` — user's granted actions + tier per entity
2. `GET /api/v1/permissions/metadata` — entity/field/action definitions (**scoped** to caller)

### Field visibility utility

A single utility module for consistent masked/hidden value handling across all components:

```typescript
// utils/field.ts

export const MASKED_VALUE = '****'

/** Field is redacted — user knows it exists but can't see the value */
export const isMasked  = (value: unknown): boolean => value === MASKED_VALUE

/** Field is hidden — user has no knowledge of this field */
export const isHidden  = (value: unknown): boolean => value === null || value === undefined

/** Field has a real, visible value */
export const isVisible = (value: unknown): boolean => !isMasked(value) && !isHidden(value)
```

The API uses two distinct signals:
- `null` → field does not exist for this user (tier too low). Frontend skips it.
- `"****"` → field exists but is redacted (tier grants awareness but not the value). Frontend renders `****`.

### Pages: No more `<FieldGate>`

**Current (hardcoded tier in every component):**
```tsx
<FieldGate entity="loans" minTier="standard">
  <span>{loan.interestRate}%</span>
</FieldGate>
```

**After (API response is truth):**
```tsx
// Simple field rendering — API handles visibility
{isVisible(loan.interestRate) && <span>{loan.interestRate}%</span>}

// Table cells — show **** for masked, skip for hidden
<td>{isMasked(loan.interestRate) ? '****' : loan.interestRate}</td>
```

For table columns, use metadata to decide which columns to render:

```tsx
const { isFieldVisible } = usePermissions()

// In table header — column is only rendered if user can see the field
{isFieldVisible('loans', 'interestRate') && <th>Interest Rate</th>}

// In table row
{isFieldVisible('loans', 'interestRate') && <td>{loan.interestRate}</td>}
```

### StaffGroupEditor (revised)

Currently has 134 lines of hardcoded entity/action/tier definitions. After redesign, it consumes the metadata API (Owner gets the full registry):

```tsx
const { metadata } = usePermissions()

// metadata.entities drives the entire UI — no hardcoded ENTITIES array
{Object.entries(metadata.entities).map(([key, entity]) => (
  <EntityPermissionCard
    key={key}
    entity={entity}
    currentAccess={group.featureAccess[key]}
    currentTier={group.fieldVisibility[key]}
    onChange={...}
  />
))}
```

### What gets deleted from frontend

- `ENTITIES` array in `StaffGroupEditor.tsx` (134 lines)
- `TIER_ORDER` constant in `PermissionProvider.tsx`
- All `<FieldGate>` / `<Field>` components with hardcoded `minTier` props
- `canSeeField()` and `fieldTier()` functions in PermissionProvider
- The orphaned `StaffGroupListPage.tsx` with legacy `AVAILABLE_PERMISSIONS`

---

## Component 7: Backend Validation

### On staff group save

When creating/updating a staff group, the backend validates that the permission configuration is consistent with the registry:

```kotlin
// StaffGroupService.kt
fun validateGroupPermissions(featureAccess: Map<String, EntityAccessPayload>) {
    for ((entity, access) in featureAccess) {
        // Reject unknown entities
        val def = PermissionRegistry.getEntityDef(entity)
            ?: throw BadRequestException("Unknown entity: $entity")

        // Reject unknown actions
        val validActions = def.actions.map { it.key }.toSet()
        val unknownActions = access.actions.toSet() - validActions
        if (unknownActions.isNotEmpty()) {
            throw BadRequestException("Unknown actions for $entity: $unknownActions")
        }

        // Enforce action dependencies
        val violations = PermissionRegistry.validateActionDeps(entity, access.actions)
        if (violations.isNotEmpty()) {
            throw BadRequestException("Dependency violations for $entity: ${violations.joinToString()}")
        }
    }
}
```

This means the backend rejects invalid permission configurations instead of trusting the frontend. A staff group cannot be saved with "Edit" enabled but "View Profile" disabled.

---

## Migration Path

This redesign is **incremental** — each phase is independently deployable.

### Phase 1: Registry + Metadata API + Startup Validation
- Create `PermissionRegistry` object with all entity/field/action definitions
- Add `@PostConstruct` startup validation
- Create `GET /api/v1/permissions/metadata` endpoint (scoped to caller)
- No changes to existing code yet — purely additive

### Phase 2: Response Shaper + Principal Guards
- Replace `FieldMasker` with `ResponseShaper` (Owner bypass, deny-by-default, cross-entity support)
- Add `shaperFor()` factory with explicit handling for Owner, Staff, Investor, unassigned Staff
- Add Investor guard in security config
- Update mappers to build full responses; shaping at service/controller layer
- Backend behavior is identical externally — cleaner code internally

### Phase 3: Frontend Metadata Consumption
- Update `PermissionProvider` to fetch scoped metadata
- Add `visibleFields()` / `isFieldVisible()` to the permission context
- Create `utils/field.ts` with `isVisible()`, `isMasked()`, `isHidden()`
- Update `StaffGroupEditor` to use metadata instead of hardcoded `ENTITIES`

### Phase 4: Remove Frontend Field Gates + Owner Routes
- Replace `<FieldGate>` usage in pages with metadata-driven visibility and field utilities
- Add `<OwnerRoute>` guard for Owner-only pages
- Delete `FieldGate` component, `canSeeField()`, `fieldTier()`, `TIER_ORDER`
- Delete `StaffGroupListPage.tsx` (legacy)

### Phase 5: Backend Validation
- Add `validateGroupPermissions()` to staff group create/update flow
- Enforce action dependencies server-side
- Add metadata version field and frontend cache invalidation

---

## Benefits

| Before | After |
|--------|-------|
| Field tiers hardcoded in 10+ frontend files | Field tiers defined once in `PermissionRegistry` |
| Frontend decides what to show/hide | Backend shapes the response; frontend renders what it gets |
| Action lists duplicated in backend + frontend | Single definition in registry, served via metadata API |
| No dependency validation on backend | Backend validates action dependencies on group save |
| Adding a new field requires editing mapper + page + StaffGroupEditor | Adding a new field = one `FieldDef` in the registry |
| `<FieldGate minTier="standard">` scattered everywhere | Pages render API response directly; no tier logic |
| Two staff group UIs (legacy + modern) | One UI driven by metadata API |
| Owner is a staff user with max permissions | Owner bypasses the system entirely via `OWNER_BYPASS` |
| `tierFor()` defaults to "full" — new entities exposed | Deny-by-default — new entities invisible until configured |
| Metadata leaks full registry to all users | Scoped metadata — staff only see their accessible entities/fields |
| `shape()` mutates its input | Immutable shaping — copies before modifying |
| `shapeTyped()` undefined | Implemented via Jackson `ObjectMapper.convertValue()` |
| Action keys are unchecked magic strings | `@PostConstruct` validation catches dangling references at startup |
| No cache invalidation for metadata | Version field + visibility change listener |
| Masked value checks scattered (`!== '****'`) | Single utility: `isVisible()`, `isMasked()`, `isHidden()` |
| No Investor guard on staff endpoints | Security config blocks Investor + belt-and-suspenders in shaperFor |
| Staff without group gets 500 | Staff without group gets `NO_ACCESS` shaper — can log in, sees empty dashboard |

---

## Resolved Questions

1. **Granularity of field visibility** — Tiers remain per-entity (e.g., "investors: basic"). No per-field overrides. The tier is a ceiling. This keeps the group config UX simple and the registry declarative.

2. **Cross-entity field references** — Resolved via `sourceEntity` on `FieldDef`. The `ResponseShaper.shape()` method uses the source entity's tier for the visibility check. Example: `investorName` on a loan response uses the `investors` tier.

3. **Dynamic field definitions** — Deferred. If tenants add custom fields in the future, the registry would merge static definitions with tenant-specific ones from the database. The current design does not block this.
