# Sprint: Two-Layer Identity — Global Users + Portfolio-Scoped Data

**Goal:** One email = one user. Portfolio = data boundary. Cross-tenant portfolio sharing works.

---

## Current State (Broken)

- `users` table has `UNIQUE(tenant_id, email)` — same email can exist in multiple tenants
- Inviting jane@org.com to a portfolio creates a NEW user record under the inviter's tenant
- Auth picks ONE user record → locks to one tenant → can't see cross-tenant portfolios
- Data queries use `WHERE tenant_id = ?` — excludes cross-tenant portfolio data

## Target State

- `users` table has `UNIQUE(email)` — one user per email globally
- User's `tenant_id` = "home tenant" (billing/settings owner)
- Inviting jane@org.com looks up the existing global user record
- Auth resolves to the single user → JWT carries global userId + homeTenantId
- Portfolio switcher shows ALL portfolios the user is a member of
- Data queries use `WHERE portfolio_id = ?` for portfolio-scoped resources

---

## Phase 1: Global User Identity (Migration + Auth)

### Task 1.1: Database migration — deduplicate users

```sql
-- Step 1: Remove the (tenant_id, email) unique constraint
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_tenant_id_email_key;

-- Step 2: Add global email uniqueness
-- First deduplicate: keep the oldest user per email, delete newer duplicates
-- (In practice, most installs have one user per email since it's single-tenant)
ALTER TABLE users ADD CONSTRAINT users_email_unique UNIQUE (email);

-- Step 3: Add home_tenant_id column (initially same as tenant_id)
-- tenant_id remains but becomes "home tenant" semantically
```

**Risk:** If duplicates exist, need a merge strategy. For now, keep the first user record per email.

### Task 1.2: Update invite flow — reuse existing users

When inviting a user to a portfolio:
1. Look up `users.findByEmail(email)` globally
2. If user exists → add to `portfolio_members` with their existing user ID
3. If user doesn't exist → create ONE user record (with inviter's tenant as home tenant)
4. Never create duplicate user records

### Task 1.3: Update OTP auth — global user lookup

The OTP provider already does global email lookup as a fallback. Make it the primary:
1. `findByEmail(email)` → returns the single global user
2. JWT carries: `userId` (global), `tenantId` (user's home tenant), `email`

### Task 1.4: Update signup flow — conditional sample portfolio

When a new user signs up:
1. Check if they have any `portfolio_members` entries (from invitations)
2. If yes → skip Sample Portfolio creation, navigate to first invited portfolio
3. If no → create home tenant + Sample Portfolio (current behavior)

---

## Phase 2: Portfolio-Scoped Data Queries

### Task 2.1: Identify all tenant-scoped queries

Every `findByTenantId` in repositories that deal with portfolio data needs to become `findByPortfolioId`. Resources affected:
- `loans` — already has `portfolio_id` column ✓
- `investors` (lenders) — already has `portfolio_id` column ✓
- `repayment_schedules` — has `tenant_id`, needs portfolio scope via loan
- `payments` — has `tenant_id`, needs portfolio scope via loan
- `tasks` — has `tenant_id`, needs `portfolio_id` column
- `loan_documents` — scoped via loan → portfolio
- `kyc_documents` — scoped via lender → portfolio

### Task 2.2: Add portfolio_id where missing

```sql
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS portfolio_id UUID REFERENCES portfolios(id);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS portfolio_id UUID REFERENCES portfolios(id);
-- Backfill from existing loan relationships
```

### Task 2.3: Update repositories

For each repository with `findByTenantId`:
- Add `findByPortfolioId` variant
- Update controllers to pass `portfolioId` from header instead of `tenantId` from JWT
- Keep `findByTenantId` for tenant-level queries (billing, settings)

### Task 2.4: Update dashboard and list endpoints

- `BorrowerDashboardController` → query by portfolio_id
- `LoanController.getLoans` → filter by portfolio_id
- `LenderController` → filter by portfolio_id
- `TaskController` → filter by portfolio_id
- `PaymentController` → filter by portfolio_id

---

## Phase 3: Signup Flow + Portfolio Switcher

### Task 3.1: Update portfolio switcher

The switcher already queries `portfolio_members.findByUserId(userId)`. Once user identity is global, this automatically returns cross-tenant portfolios.

### Task 3.2: Update post-login routing

After login:
1. Fetch all portfolio memberships for the user
2. If 0 memberships → error state (shouldn't happen — signup creates at least one)
3. If 1 membership → auto-select that portfolio
4. If multiple → show portfolio picker or last-used

### Task 3.3: Sample portfolio conditional creation

In `TenantService.signup()`:
1. After creating user + home tenant
2. Check `portfolio_members.findByUserId(newUser.id)`
3. If entries exist (from prior invitations) → skip sample portfolio
4. If empty → create sample portfolio with seed data

---

## What Does NOT Change

| Component | Why |
|---|---|
| IAM scoped RBAC | Already works on portfolio scope via X-Portfolio-Id header |
| Portfolio Settings | All 11 tabs are portfolio-scoped, not tenant-scoped |
| Tenant table | Still exists for billing, workspace settings, plan limits |
| `@RequiresPermission` | Already resolves scope from header |

---

## Execution Order

1. Task 1.1 — DB migration (global email uniqueness)
2. Task 1.2 — Update invite flow (reuse existing users)
3. Task 1.3 — Update OTP auth (global lookup)
4. Task 1.4 — Conditional sample portfolio
5. Task 2.2 — Add portfolio_id columns
6. Task 2.3 — Update critical repositories (loans, lenders, tasks)
7. Task 2.4 — Update dashboard + list controllers
8. Task 3.1-3.3 — Frontend flow updates

## Estimated Effort

| Phase | Effort |
|-------|--------|
| Phase 1: Global identity | 1-2 days |
| Phase 2: Portfolio-scoped queries | 2-3 days |
| Phase 3: Frontend flow | 1 day |
| **Total** | **4-6 days** |
