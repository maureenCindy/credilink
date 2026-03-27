# Loan Portfolios — Implementation Guide

**Date**: 2026-03-28
**Spec**: [FEATURE-LOAN-PORTFOLIO.pdf](../roadmap/FEATURE-LOAN-PORTFOLIO.pdf)
**Status**: Ready for implementation

---

## 1. Current State Assessment

### What exists today

RepayIntel currently operates as a **flat, tenant-scoped system** — every lender, loan, payment, and document belongs to a tenant via `tenant_id`. There is no sub-grouping within a tenant. All loans appear in one list, all lenders in one list, all dashboard metrics aggregate everything.

This works for a single business but breaks down when:
- A borrower has loans from multiple businesses (restaurant + catering)
- Different team members should see different subsets of data
- A lender should only see loans where they are the lender, not the borrower's entire book

### What the spec introduces

Portfolios add a **second level of isolation** within a tenant: `tenant_id → portfolio_id → data`. Every lender, loan, document, and report becomes portfolio-scoped. Users can belong to multiple portfolios with different roles per portfolio.

### Architectural impact

This is a **cross-cutting change** — it touches every query, every controller, every frontend page. The migration path (existing data → default portfolio) must be seamless.

---

## 2. Data Model

### New tables

```sql
-- Core portfolio entity
CREATE TABLE portfolios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    owner_id UUID NOT NULL REFERENCES users(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    default_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    portfolio_type VARCHAR(50),  -- BUSINESS, INVESTMENT_CLUB, PERSONAL, REAL_ESTATE, OTHER
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE, ARCHIVED
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, name)
);

CREATE INDEX idx_portfolios_tenant ON portfolios(tenant_id);
CREATE INDEX idx_portfolios_owner ON portfolios(owner_id);

-- Portfolio membership with per-portfolio roles
CREATE TABLE portfolio_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,  -- OWNER, ADMIN, EDITOR, VIEWER, LENDER
    invited_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, user_id)
);

CREATE INDEX idx_portfolio_members_user ON portfolio_members(user_id);
CREATE INDEX idx_portfolio_members_portfolio ON portfolio_members(portfolio_id);

-- Loan movement history (for audit trail when loans are transferred)
CREATE TABLE loan_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    loan_id UUID NOT NULL REFERENCES loans(id),
    from_portfolio_id UUID NOT NULL REFERENCES portfolios(id),
    to_portfolio_id UUID NOT NULL REFERENCES portfolios(id),
    moved_by UUID NOT NULL REFERENCES users(id),
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### Modified tables

```sql
-- Add portfolio_id to existing tenant-scoped tables
ALTER TABLE investors ADD COLUMN portfolio_id UUID REFERENCES portfolios(id);
ALTER TABLE loans ADD COLUMN portfolio_id UUID REFERENCES portfolios(id);

CREATE INDEX idx_investors_portfolio ON investors(portfolio_id);
CREATE INDEX idx_loans_portfolio ON loans(portfolio_id);

-- Update subscription plans to include portfolio limits
ALTER TABLE subscription_plans ADD COLUMN max_portfolios INT NOT NULL DEFAULT 1;
ALTER TABLE subscription_plans ADD COLUMN max_lenders_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN max_loans_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN max_members_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN cross_portfolio_reporting BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE subscription_plans ADD COLUMN portfolio_branding BOOLEAN NOT NULL DEFAULT false;
```

### Migration: existing data → default portfolio

```sql
-- For each tenant, create a default portfolio from existing data
INSERT INTO portfolios (id, tenant_id, owner_id, name, description, default_currency, status)
SELECT gen_random_uuid(), t.id, t.owner_user_id, t.name || '''s Portfolio',
       'Default portfolio (auto-created during migration)', 'USD', 'ACTIVE'
FROM tenants t
WHERE t.owner_user_id IS NOT NULL;

-- Assign all existing lenders to the default portfolio
UPDATE investors SET portfolio_id = p.id
FROM portfolios p
WHERE investors.tenant_id = p.tenant_id AND investors.portfolio_id IS NULL;

-- Assign all existing loans to the default portfolio
UPDATE loans SET portfolio_id = p.id
FROM portfolios p
WHERE loans.tenant_id = p.tenant_id AND loans.portfolio_id IS NULL;

-- Make portfolio_id NOT NULL after migration
ALTER TABLE investors ALTER COLUMN portfolio_id SET NOT NULL;
ALTER TABLE loans ALTER COLUMN portfolio_id SET NOT NULL;

-- Add portfolio owner as OWNER member
INSERT INTO portfolio_members (portfolio_id, user_id, role)
SELECT p.id, p.owner_id, 'OWNER'
FROM portfolios p
ON CONFLICT DO NOTHING;
```

---

## 3. Backend Architecture

### New entities

```
com.credilink.entity.Portfolio
com.credilink.entity.PortfolioMember
com.credilink.entity.LoanMovement
com.credilink.enums.PortfolioRole      (OWNER, ADMIN, EDITOR, VIEWER, LENDER)
com.credilink.enums.PortfolioStatus    (ACTIVE, ARCHIVED)
com.credilink.enums.PortfolioType      (BUSINESS, INVESTMENT_CLUB, PERSONAL, REAL_ESTATE, OTHER)
```

### Portfolio context pattern

Similar to how `tenant_id` is extracted from JWT and set in `TenantContext`, portfolio context will be extracted from the URL path (`/api/v1/portfolios/{portfolioId}/...`) and validated against the user's membership:

```kotlin
@Component
class PortfolioContext {
    private val current = ThreadLocal<UUID?>()
    fun get(): UUID? = current.get()
    fun require(): UUID = current.get() ?: throw IllegalStateException("No portfolio context")
    fun set(portfolioId: UUID?) { current.set(portfolioId) }
    fun clear() { current.remove() }
}
```

### Service layer changes

Every service that queries lenders or loans needs a portfolio-scoped overload:

```kotlin
// Before (tenant-scoped)
fun getLoans(tenantId: UUID, ...) = loanRepository.findByTenantId(tenantId, pageable)

// After (portfolio-scoped)
fun getLoans(tenantId: UUID, portfolioId: UUID, ...) =
    loanRepository.findByTenantIdAndPortfolioId(tenantId, portfolioId, pageable)
```

### API structure

The spec calls for `/api/portfolios/{id}/...`. To maintain backward compatibility during migration, both patterns will work:

```
# Portfolio-scoped (new)
GET  /api/v1/portfolios                           # List user's portfolios
POST /api/v1/portfolios                           # Create portfolio
GET  /api/v1/portfolios/{id}                      # Get portfolio details
PUT  /api/v1/portfolios/{id}                      # Update portfolio
GET  /api/v1/portfolios/{id}/lenders              # Lenders in portfolio
GET  /api/v1/portfolios/{id}/loans                # Loans in portfolio
GET  /api/v1/portfolios/{id}/dashboard            # Portfolio dashboard
GET  /api/v1/portfolios/{id}/members              # Portfolio members
POST /api/v1/portfolios/{id}/members              # Invite member
POST /api/v1/portfolios/{id}/loans/{loanId}/move  # Move loan

# Consolidated (cross-portfolio)
GET  /api/v1/portfolios/consolidated/dashboard    # Rollup across all portfolios

# Legacy (will map to default portfolio — backward compatibility)
GET  /api/v1/lenders                              # → default portfolio lenders
GET  /api/v1/loans                                # → default portfolio loans
```

### Plan enforcement updates

```kotlin
class PlanEnforcementService {
    fun checkCanCreatePortfolio(tenantId: UUID) {
        val current = portfolioRepository.countByTenantIdAndStatusNot(tenantId, PortfolioStatus.ARCHIVED)
        val plan = getActivePlan(tenantId)
        if (current >= plan.maxPortfolios)
            throw PlanLimitExceededException("Portfolio limit reached")
    }

    fun checkCanCreateLender(tenantId: UUID, portfolioId: UUID) {
        val current = lenderRepository.countByPortfolioId(portfolioId)
        val plan = getActivePlan(tenantId)
        val limit = plan.maxLendersPerPortfolio ?: plan.maxLenders
        if (current >= limit) throw PlanLimitExceededException(...)
    }
}
```

---

## 4. Frontend Architecture

### Portfolio context in state

```typescript
// New store: stores/portfolio.store.ts
interface PortfolioStore {
  portfolios: Portfolio[]
  activePortfolioId: string | null  // null = consolidated view
  setActive: (id: string | null) => void
  fetch: () => Promise<void>
}
```

### Portfolio switcher component

Lives in the Sidebar header, below the tenant name. Dropdown shows:
- "All Portfolios" (consolidated view)
- List of user's portfolios
- "Create New Portfolio" (if plan allows)
- "Manage Portfolios" (settings link)

Switching portfolio:
1. Updates `portfolio.store.ts`
2. Calls `queryClient.invalidateQueries()` to refetch all data
3. Updates URL to `/portfolios/{id}/dashboard`

### Route structure change

```
/portfolios                    → All Portfolios dashboard (consolidated)
/portfolios/:id/dashboard      → Portfolio-specific dashboard
/portfolios/:id/lenders        → Portfolio-specific lender list
/portfolios/:id/loans          → Portfolio-specific loan list
/portfolios/:id/settings       → Portfolio settings & members
```

### API client update

```typescript
// api/client.ts — add portfolio context to requests
apiClient.interceptors.request.use((config) => {
  const portfolioId = usePortfolioStore.getState().activePortfolioId
  if (portfolioId) {
    config.headers['X-Portfolio-Id'] = portfolioId
  }
  // ... existing token logic
})
```

---

## 5. Stakeholder Improvements

### From the borrower's perspective

The spec is solid for the **borrower as platform operator** (managing their loans). Here are improvements from other stakeholders' perspectives:

**For the borrower (primary user):**

1. **Repayment calendar across portfolios** — The consolidated view shows numbers, but borrowers need a unified calendar showing "what's due when" across all portfolios. This prevents missed payments when managing multiple businesses. Add a `GET /api/v1/portfolios/consolidated/calendar` endpoint.

2. **Portfolio health comparison** — Side-by-side health scores per portfolio so borrowers can identify which business is underperforming. The spec has `Repayment Pressure Index` but doesn't mention per-portfolio comparison. Add a comparison widget to the consolidated dashboard.

3. **Quick-move for restructured loans** — When a borrower restructures a business (e.g., restaurant becomes a franchise), they need to move multiple loans at once. The spec only covers single-loan moves (FR-20). Add batch move capability.

4. **Default portfolio on signup** — The spec says "New Portfolio starts empty" (FR-04) but first-time users shouldn't face an empty state. The first portfolio should be pre-populated with sample data or a guided tour.

**For lenders (view-only stakeholders):**

5. **Lender notification on portfolio move** — When a loan is moved between portfolios, the lender loses their view-only context. Add automatic notification: "Your loan [CODE] has been moved to [Portfolio Name]. Your access continues."

6. **Lender statement per portfolio** — Lenders should be able to download a statement scoped to the portfolio they have access to, not just per-loan. This gives them a complete picture of their exposure to one business.

7. **Lender-initiated communication per portfolio** — If a lender has concerns about a specific business, they should be able to message the borrower within the portfolio context, not globally.

**For team members (staff/officers):**

8. **Portfolio assignment in task creation** — Tasks currently have `assignedOfficerId` and `assignedGroupId`. Add `portfolioId` so tasks are portfolio-scoped. A loan officer managing the restaurant portfolio shouldn't see catering tasks.

9. **Portfolio-scoped notifications** — The `NotificationScheduler` currently sends reminders for all loans. With portfolios, notifications should indicate which portfolio the overdue loan belongs to, so the right team member acts.

10. **Per-portfolio export templates** — Different businesses may need different export formats (restaurant has asset classes, investment club has different headers). Allow portfolio-specific export configuration.

**For the platform (operational improvements):**

11. **Portfolio-level audit trail** — The existing `AuditService` logs at tenant level. Add portfolio_id to audit entries so admins can see "what happened in the restaurant portfolio" without filtering through all activity.

12. **Portfolio archive with data retention policy** — The spec mentions archiving (FR-23-25) but doesn't address data retention. Archived portfolios should have configurable retention (e.g., auto-delete after 7 years for compliance).

13. **Portfolio cloning** — When a borrower opens a second restaurant, they want the same lender structure, same document templates, same team roles. Add "Clone Portfolio" to copy structure (not data) from an existing portfolio.

---

## 6. Technical Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| Every query needs portfolio_id filtering | High | Create `PortfolioAwareRepository` base interface; add portfolio_id to specification patterns |
| Existing data migration breaks FK constraints | High | Nullable portfolio_id during migration; enforce NOT NULL after backfill |
| Dashboard performance with cross-portfolio aggregation | Medium | Cache consolidated metrics in Redis (5min TTL); lazy-load per-portfolio details |
| Plan enforcement becomes portfolio-aware | Medium | Extend PlanEnforcementService; add per-portfolio limits alongside global limits |
| Frontend route restructuring breaks bookmarks | Medium | Keep legacy routes working via redirect; portfolio-scoped routes are additive |
| IAM integration with portfolio roles | Medium | Map portfolio roles (Owner/Admin/Editor/Viewer/Lender) to IAM resources+actions per portfolio |

---

## 7. Open Questions from Spec (with recommendations)

| Question | Recommendation |
|----------|---------------|
| Portfolio-level branding for Pro users? | No — keep simple. Branding is Enterprise-only. Pro users get enough with 3 portfolios. |
| Can lenders be shared across portfolios? | No for v1. Same lender, different portfolios = separate records. This avoids cross-portfolio data leaks. Revisit in v2 with "linked lender" concept. |
| Portfolio count vs total loan limits? | Portfolio count limits (as spec suggests). Total loan limits are confusing when distributed across portfolios. Per-portfolio limits are cleaner. |
