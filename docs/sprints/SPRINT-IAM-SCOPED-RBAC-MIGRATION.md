# Sprint: IAM Scoped RBAC Migration

**Goal:** Replace RepayIntel's custom JSONB permission system with IAM v1.3.0's scoped RBAC. After this sprint, all authorization — resource access, action enforcement, and field visibility — flows through IAM.

**Pre-requisites:**
- IAM plugin v1.3.0 published to maven local ✅
- Portfolio roles UI (Roles tab in Portfolio Settings) built ✅
- Portfolio member management built ✅
- `ResponseShaper` currently returns `OWNER_BYPASS` for all users (no enforcement) ✅

---

## Phase 1: Upgrade + Foundation (Tasks 1–3)

### Task 1: Upgrade IAM dependency to v1.3.0

**What:** Bump `iam-spring-boot-starter` from 1.2.3 → 1.3.0 in `build.gradle.kts`. Verify the app boots cleanly.

**Changes:**
- `backend/build.gradle.kts` — version bump
- Run `./gradlew bootRun` — confirm no startup errors
- Verify new migration `V5__create_scopes.sql` runs (creates `iam_scopes` table, adds `scope_id` to `iam_user_roles`)

**Risk:** Bean name conflicts, migration ordering. Test boot before proceeding.

**Verification:** App starts, Flyway migrations pass, existing login/OTP flow works.

---

### Task 2: Create IAM scopes for portfolios

**What:** When a portfolio is created, also create an IAM scope. Backfill existing portfolios.

**Changes:**
- Create `RepayIntelScopeManager` service that wraps IAM's scope admin API
- Call `POST /api/iam/v1/scopes` with `{ scopeType: "portfolio", externalScopeId: portfolio.id, name: portfolio.name }`
- Wire into `PortfolioService.createPortfolio()` and `createDefaultPortfolio()`
- Write a one-time migration/startup hook to backfill scopes for existing portfolios

**Data model mapping:**
```
RepayIntel Portfolio → IAM Scope
portfolio.id         → scope.externalScopeId
"portfolio"          → scope.scopeType
portfolio.name       → scope.name
```

**Verification:** Create a new portfolio → verify `iam_scopes` row exists. Boot with existing data → verify backfill creates scopes for existing portfolios.

---

### Task 3: Create IAM roles matching portfolio system roles

**What:** Create IAM roles for our 5 system roles (Admin, Finance, Loan Officer, Auditor, Viewer) and define their permissions using IAM's resource/action/permission model.

**Changes:**
- On first boot or via a startup initializer, create IAM roles per tenant:
  - `portfolio-admin`, `portfolio-finance`, `portfolio-loan-officer`, `portfolio-auditor`, `portfolio-viewer`
- For each role, create IAM permissions matching our current JSONB structure:
  - Map each resource + action combination to an `iam_permission` row
  - e.g. role `portfolio-finance` gets `(loans, read)`, `(loans, update)`, `(repayments, read)`, `(repayments, create)`, etc.

**Resource/action mapping (from PortfolioRoleSeeder):**

| Resource | Actions |
|----------|---------|
| lenders | read, create, update, export, read_documents, upload_documents |
| loans | read, create, update, change_status, export, read_documents, upload_documents, delete_documents |
| repayments | read, create, upload_proof, read_documents, export |
| payments | read, approve, reject, export |
| tasks | read_own, read_all, create, complete |
| reports | read, export_csv, export_pdf |
| analytics | read |
| auditlogs | read |
| settings | read, update |
| members | read, invite, remove, change_role |

**Verification:** Query `iam_roles` and `iam_role_permissions` — verify 5 roles with correct permissions exist per tenant.

---

## Phase 2: Scope Resolution + Assignment (Tasks 4–6)

### Task 4: Implement IamScopeResolver

**What:** Tell IAM how to extract the portfolio scope from incoming requests.

**Changes:**
- Create `PortfolioScopeResolver` implementing `IamScopeResolver`
- Resolution strategy (in order):
  1. `X-Portfolio-Id` request header (set by frontend)
  2. `portfolioId` path variable (from URL like `/api/v1/portfolios/{portfolioId}/...`)
  3. Return null if neither → tenant-wide evaluation

```kotlin
@Component
class PortfolioScopeResolver(
    private val scopeService: IamScopeService
) : IamScopeResolver {
    override fun resolveScope(request: HttpServletRequest): ScopeContext? {
        val portfolioId = request.getHeader("X-Portfolio-Id")
            ?: extractFromPath(request.requestURI)
            ?: return null
        val scope = scopeService.findByExternalId(
            tenantId = TenantContext.get()!!,
            scopeType = "portfolio",
            externalScopeId = portfolioId
        ) ?: return null
        return ScopeContext("portfolio", scope.id!!)
    }
}
```

**Verification:** Make an API call with `X-Portfolio-Id` header → verify scope resolves. Call without header → verify null (tenant-wide).

---

### Task 5: Sync portfolio members → IAM scoped role assignments

**What:** When a user is added to a portfolio with a role, also assign the corresponding IAM role within the IAM scope.

**Changes:**
- When `PortfolioMemberService.inviteMember()` runs:
  1. Look up the IAM role matching the portfolio role name
  2. Call `POST /api/iam/v1/scopes/{scopeId}/roles` to assign `{ userId, roleId }`
- When `reassignRole()` runs: remove old scoped role, assign new one
- When `removeMember()` runs: remove scoped role assignment
- Backfill: on startup, sync existing `portfolio_members` → `iam_user_roles`

**Mapping:**
```
portfolio_members.user_id       → iam_user_roles.user_id
portfolio_members.portfolio_role → iam_user_roles.role_id (matched by name)
portfolio.iam_scope_id          → iam_user_roles.scope_id
```

**Verification:** Invite member as Finance → verify `iam_user_roles` row with correct `scope_id`. Reassign to Auditor → old row removed, new row added.

---

### Task 6: Frontend — send portfolio scope with requests

**What:** The frontend sends the active portfolio ID with every API request so the backend can resolve scope.

**Changes:**
- Update `apiClient` interceptor in `frontend/src/api/client.ts`:
  ```typescript
  apiClient.interceptors.request.use((config) => {
    const portfolioId = usePortfolioStore.getState().activePortfolioId
    if (portfolioId) {
      config.headers['X-Portfolio-Id'] = portfolioId
    }
    // ... existing token logic
  })
  ```
- This single change makes ALL API calls scope-aware automatically

**Verification:** Open browser DevTools → verify `X-Portfolio-Id` header on every API request when a portfolio is active.

---

## Phase 3: Backend Enforcement (Tasks 7–8)

### Task 7: Add @RequiresPermission to portfolio-scoped endpoints

**What:** Enforce permissions on every portfolio-scoped API endpoint.

**Changes:** Add annotations to controllers:

```kotlin
// LoanController
@RequiresPermission(resource = "loans", action = "read", scopeParam = "portfolioId")
fun getLoans(@PathVariable portfolioId: UUID, ...) { }

@RequiresPermission(resource = "loans", action = "create", scopeParam = "portfolioId")
fun createLoan(@PathVariable portfolioId: UUID, ...) { }

// LenderController
@RequiresPermission(resource = "lenders", action = "read")
fun getLenders(...) { }
```

**Endpoints to annotate:**

| Controller | Endpoints | Resource | Notes |
|-----------|-----------|----------|-------|
| LoanController | GET/POST/PUT/DELETE /loans | loans | Scope from header (no portfolioId in URL) |
| LenderController | GET/POST/PUT/DELETE /lenders | lenders | Scope from header |
| TaskController | CRUD /tasks | tasks | Scope from header |
| PaymentController | CRUD /payments | payments | Scope from header |
| ReportsController | GET /reports/* | reports | Scope from header |
| PortfolioMemberController | CRUD /portfolios/{id}/members | members | Scope from path |
| ReminderRuleController | CRUD /portfolios/{id}/reminders | settings | Scope from path |
| LifecycleStageController | GET/PATCH | settings | Scope from path |
| DocumentTemplateController | CRUD | settings | Scope from path |

**Verification:** Login as a Viewer-role user → verify they can read loans but get 403 on create. Login as Finance → verify they can record payments but can't delete loans.

---

### Task 8: Replace ResponseShaper with IAM field permissions

**What:** Instead of returning `OWNER_BYPASS` for everyone, build the `ResponseShaper` from the user's resolved IAM permissions.

**Changes:**
- Modify `StaffPermissionService.getResponseShaper()`:
  ```kotlin
  fun getResponseShaper(userId: UUID, tenantId: UUID, role: String): ResponseShaper {
      val scopeId = // resolve from current request context
      val permissions = permissionResolverService.resolvePermissions(userId, tenantId, scopeId)
      return ResponseShaper.fromIamPermissions(permissions)
  }
  ```
- Add `ResponseShaper.fromIamPermissions()` factory that maps IAM permission sets to field visibility tiers
- The Roles tab in Portfolio Settings becomes the single source of truth — changes propagate to IAM → affect real API responses

**Verification:** Assign a user the Viewer role → verify they can't see `principalAmount` in loan list API response. Change their role to Finance → verify they can see it.

---

## Phase 4: Frontend Enforcement (Tasks 9–10)

### Task 9: Replace custom PermissionProvider with IAM hooks

**What:** Replace RepayIntel's `PermissionProvider` (which reads from a hardcoded stub endpoint) with IAM's `useScopedPermissions` hook.

**Changes:**
- Replace `PermissionProvider` implementation:
  ```typescript
  import { useScopedPermissions } from '@mpofusindie/iam-react'

  function PermissionProvider({ children }) {
    const portfolioId = useActivePortfolio()?.id
    const { permissions, canDo, loading } = useScopedPermissions(portfolioId)
    // ... provide to context
  }
  ```
- Replace `Can` component with IAM's `ActionGuard`:
  ```tsx
  // Before
  <Can entity="loans" action="Create">...</Can>

  // After
  <ActionGuard resource="loans" action="create" scopeId={portfolioId}>...</ActionGuard>
  ```
- Replace `isFieldVisible()` with IAM's `FieldGuard`

**Verification:** Login as Viewer → verify "New Loan" button is hidden. Login as Admin → verify all actions visible.

---

### Task 10: Cleanup — remove JSONB permissions

**What:** Remove the custom JSONB permission system now that IAM handles everything.

**Changes:**
- Remove `portfolio_roles.permissions` JSONB column (migration)
- Remove `PortfolioRoleSeeder` — roles are now IAM roles
- Remove `StaffPermissionService` — replaced by IAM's resolver
- Remove `ResponseShaper` class — replaced by IAM's field filtering
- Remove stub endpoints: `/users/me/permissions`, `/permissions/metadata`
- Remove `permission/` package
- Update Roles tab in Portfolio Settings to read/write IAM role permissions instead of JSONB

**NOT removed:**
- `portfolio_roles` table — still useful as a mapping layer (name, description, system flag)
- `portfolio_members` table — still the source for user-portfolio relationships

**Verification:** Full regression test. Every page loads, permissions enforced, field visibility works.

---

## Phase Summary

| Phase | Tasks | What it achieves |
|-------|-------|-----------------|
| 1. Foundation | 1–3 | IAM v1.3.0 running, scopes + roles created |
| 2. Wiring | 4–6 | Scope resolution, role sync, frontend sends scope header |
| 3. Backend enforcement | 7–8 | `@RequiresPermission` on endpoints, field masking from IAM |
| 4. Frontend enforcement | 9–10 | UI guards from IAM, JSONB cleanup |

---

## Rollback Plan

Each phase is independently testable. If issues arise:
- **Phase 1 fails:** Downgrade to v1.2.3, remove new migration
- **Phase 2 fails:** Remove scope resolver, stop sending header — falls back to tenant-wide
- **Phase 3 fails:** Remove `@RequiresPermission` annotations — back to unenforced
- **Phase 4 fails:** Revert `PermissionProvider` — custom stub still works

---

## Estimated Effort

| Phase | Effort |
|-------|--------|
| Phase 1: Foundation | 1 day |
| Phase 2: Wiring | 1 day |
| Phase 3: Backend enforcement | 1–2 days |
| Phase 4: Frontend enforcement | 1–2 days |
| Testing + fixes | 1 day |
| **Total** | **5–7 days** |

---

## Dependencies

- IAM v1.3.0 in maven local ✅
- `@mpofusindie/iam-react` v1.3.0 — need to install the frontend package
- No database downtime — all migrations are additive
- No breaking API changes — frontend works throughout migration

---

## Success Criteria

1. User with Finance role in Portfolio A can record payments, view reports
2. Same user with Viewer role in Portfolio B can only read loans
3. `@RequiresPermission` returns 403 for unauthorized actions
4. Field masking returns `****` for restricted fields based on scoped role
5. Roles tab in Portfolio Settings modifies IAM permissions (not JSONB)
6. All existing 10 pages function correctly with scoped permissions
7. No `OWNER_BYPASS` anywhere — real permissions for everyone
