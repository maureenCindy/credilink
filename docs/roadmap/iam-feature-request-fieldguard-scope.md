# Feature Request: Scope-Aware FieldGuard & Role Simulation Support

**Plugin**: `@mpofusindie/iam-react` + `iam-spring-boot-starter`
**Requested by**: RepayIntel
**Priority**: High
**Target version**: v1.3.1+

---

## Problem Statement

RepayIntel uses **portfolio-scoped RBAC** — each portfolio is an IAM scope, and users have different roles per portfolio. The current `<FieldGuard>` component and `IAMProvider` resolve permissions at the **tenant level only**, with no awareness of the active scope.

This creates two gaps:

1. **`<FieldGuard>` ignores scope** — it calls `GET /api/iam/v1/me/permissions` without a scope parameter, so field visibility is resolved globally rather than per-portfolio. A user who is "Admin" in Portfolio A and "Viewer" in Portfolio B sees the same field access in both.

2. **No role simulation support** — RepayIntel's "View as" feature lets admins preview what other roles see. `<FieldGuard>` reads from `IAMProvider`'s context which only knows the real user's permissions, so it can't reflect the simulated role's field access.

### Current Workaround

RepayIntel maintains a **parallel `PermissionProvider`** that:
- Fetches permissions via a custom endpoint that translates portfolio ID → IAM scope UUID
- Exposes `getFieldVisibility(entity, field)` returning `'visible' | 'masked' | 'hidden'`
- Overrides permission checks when `viewingAsRole` is set (reads from the role's JSONB permissions)

This works but duplicates logic that should live in the IAM library.

---

## Requested Changes

### 1. Scope-Aware `IAMProvider`

Allow passing a `scopeId` or `scopeExternalId` to `IAMProvider` so that `GET /me/permissions` resolves within that scope.

```tsx
<IAMProvider
  config={{
    apiUrl: IAM_API_URL,
    token: accessToken,
    scopeId: activePortfolioId,        // NEW
    scopeType: 'portfolio',            // NEW (optional, for external ID resolution)
  }}
>
```

**Backend**: The `/me/permissions` endpoint should accept an optional `X-Scope-Id` or `scope_id` query parameter. When present, resolve permissions within that scope (scoped role assignments + scoped field access).

**Frontend**: `IAMProvider` sends the scope header/param on every permission fetch. When `scopeId` changes, permissions are re-fetched.

### 2. Scope Header on `FieldFilterAdvice`

The `@FieldFiltered` interceptor currently resolves permissions without scope. It should read the scope from the request (e.g., `X-Scope-Id` header or `X-Portfolio-Id` header via the host app's `IamScopeResolver`).

**Current flow**:
```
@FieldFiltered → FieldFilterAdvice → resolve(userId, tenantId) → filter response
```

**Requested flow**:
```
@FieldFiltered → FieldFilterAdvice → resolve(userId, tenantId, scopeId) → filter response
```

The `scopeId` should come from the registered `IamScopeResolver` SPI, which the host app already implements.

### 3. `<FieldGuard>` with Dynamic Masking

Current `<FieldGuard>` supports `maskChar` (static string) or `fallback` (ReactNode). For field-level masking (e.g., showing `j••••@example.com` for a masked email), the component needs access to the field's sensitivity metadata and a masking callback.

**Option A — Render prop for masked state**:
```tsx
<FieldGuard resource="lenders" field="email">
  {(state) => {
    if (state === 'visible') return <span>{lender.email}</span>
    if (state === 'masked') return <span className="font-mono">{maskEmail(lender.email)}</span>
    return null // hidden
  }}
</FieldGuard>
```

Where `state` is `'visible' | 'masked' | 'hidden'`, derived from:
- `hidden` — field has DENY permission, `visible: false`
- `masked` — field is `isSensitive` and the role has read access but the field permission has `visible: true, editable: false` (or a new `masked: true` flag)
- `visible` — full access

**Option B — `maskFn` prop**:
```tsx
<FieldGuard
  resource="lenders"
  field="email"
  maskFn={(value) => maskEmail(value)}
>
  {lender.email}
</FieldGuard>
```

The component calls `maskFn` when the field is in masked state, passing the raw children as the value.

**Recommendation**: Option A (render prop) is more flexible and doesn't require the component to parse children.

### 4. Role Simulation Mode

Add a `simulateRole` prop (or context method) to `IAMProvider` that overrides permission resolution with a specific role's permissions — without making API calls.

```tsx
const { setSimulatedRole, clearSimulation } = useIAMSimulation()

// Start simulating
setSimulatedRole({
  features: { lenders: { access: true, actions: { crud: ['read'], ... } } },
  field_access: { lenders: { email: { visible: false }, firstName: { visible: true } } }
})

// All usePermissions(), <FieldGuard>, <ActionGuard> now use simulated data
// A banner shows "Simulating role: Finance"

// Stop simulating
clearSimulation()
```

**Requirements**:
- Simulation is client-side only — no API calls, no backend changes
- All guards (`FieldGuard`, `ActionGuard`, `FeatureGuard`) respect the simulated state
- `usePermissions()` returns simulated data when active
- A `isSimulating` flag is exposed for UI to show banners

**Input format**: The same `ResolvedPermissions` shape that `/me/permissions` returns — so the host app can fetch a role's pre-resolved permissions and pass them in.

### 5. `useFieldVisibility` Hook

Expose a hook that returns the three-state visibility for a specific field:

```tsx
const { state, isSensitive } = useFieldVisibility('lenders', 'email')
// state: 'visible' | 'masked' | 'hidden'
// isSensitive: boolean (from resource_fields.is_sensitive)
```

This is the programmatic equivalent of `<FieldGuard>` for cases where you need the state value (e.g., to decide whether to show a `mailto:` link vs plain text).

---

## Backend API Changes Summary

| Change | Endpoint / Class | Description |
|--------|-----------------|-------------|
| Scope param on permission resolution | `GET /me/permissions` | Accept `scope_id` query param or `X-Scope-Id` header |
| Scope-aware `FieldFilterAdvice` | `FieldFilterAdvice` interceptor | Read scope from `IamScopeResolver` when filtering |
| Masked field state in `ResolvedPermissions` | `field_access` response shape | Add `masked: boolean` to `FieldAccess` DTO (or derive from `isSensitive + visible`) |
| Field metadata in permission response | `field_access` response shape | Include `isSensitive` flag per field so frontend can determine masking |

## Frontend API Changes Summary

| Change | Component / Hook | Description |
|--------|-----------------|-------------|
| `scopeId` config prop | `IAMProvider` | Send scope on permission fetch |
| Render prop / three-state | `<FieldGuard>` | Support `'visible' | 'masked' | 'hidden'` via render prop |
| Simulation mode | `useIAMSimulation()` | Override permissions with role data, client-side |
| Field visibility hook | `useFieldVisibility()` | Programmatic three-state check |
| Re-fetch on scope change | `IAMProvider` internals | Invalidate + re-fetch when `scopeId` changes |

---

## Migration Path for RepayIntel

Once these features ship:

1. **Remove** RepayIntel's custom `PermissionProvider` — replace with `IAMProvider` scope config
2. **Remove** `getFieldVisibility()`, `maskValue()`, `SENSITIVE_FIELDS` — replaced by `useFieldVisibility()` and `<FieldGuard>`
3. **Remove** role simulation logic from `PermissionProvider` — replaced by `useIAMSimulation()`
4. **Replace** all `isFieldVisible()` / `getFieldVisibility()` calls with `<FieldGuard>` or `useFieldVisibility()`
5. **Keep** `@FieldFiltered` on controller endpoints (no change needed)

Estimated migration effort: ~2 days (mostly find-and-replace in ~15 page components).

---

## Context: RepayIntel's Current Architecture

- **Scoping model**: Each portfolio is an IAM scope (`iam_scopes` table, type `portfolio`)
- **Scope resolution**: `PortfolioScopeResolver` reads `X-Portfolio-Id` header → looks up IAM scope UUID
- **Field registration**: `PortfolioScopeManager.ensureResourceField()` seeds `resource_fields` table on startup
- **Field filtering**: `@FieldFiltered(resource = "lenders")` on controller endpoints
- **Role simulation**: `viewingAsRole` in Zustand store → overrides `PermissionProvider` with selected role's JSONB permissions
- **Frontend dual providers**: `IAMProvider` (for IAM hooks) + `PermissionProvider` (for scope-aware + simulation logic)
