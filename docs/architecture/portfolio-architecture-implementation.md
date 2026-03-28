# Portfolio Architecture — Unified Implementation Guide

**Date**: 2026-03-28
**Combines**: [Loan Portfolios](../roadmap/FEATURE-LOAN-PORTFOLIO.pdf) + [Signin Refactor](./signin-architecture.md)
**Supersedes**: `loan-portfolios-implementation.md`, `signin-refactor-implementation.md`
**Context**: Clean build — no migration constraints, fresh start assumed

---

## 1. What We're Building

A portfolio-centric architecture where every user interaction is scoped to a portfolio. Portfolios are isolated containers for lenders, loans, documents, tasks, and team members. The tenant becomes an invisible billing container.

### User journeys

**New user (signup):**
```
Signup → Create account + tenant → Create default portfolio with sample data
→ Send OTP → User logs in → Lands in default portfolio dashboard
→ Dismissible banner: "This is a sample portfolio. Explore, then create your own."
```

**Invited user (new account):**
```
Click invite link → Create account → Join invited portfolio with assigned role
→ Send OTP → User logs in → Lands in invited portfolio dashboard
```

**Invited user (existing account):**
```
Click invite link → Add portfolio membership → Redirect to invited portfolio
```

**Any user creating a new portfolio:**
```
Click "Create Portfolio" → Name, currency, type → Optional setup wizard
(branding, agreement template, custom roles) → Empty portfolio ready to use
```

---

## 2. Data Model

### New tables

```sql
-- Portfolios: the primary organizational container
CREATE TABLE portfolios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    owner_id UUID NOT NULL REFERENCES users(id),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    default_currency VARCHAR(3) NOT NULL DEFAULT 'USD',
    portfolio_type VARCHAR(50),  -- BUSINESS, INVESTMENT_CLUB, PERSONAL, REAL_ESTATE, OTHER
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE, ARCHIVED
    is_sample BOOLEAN NOT NULL DEFAULT false,
    brand_color VARCHAR(20),
    logo_url VARCHAR(500),
    agreement_mode VARCHAR(20) DEFAULT 'NONE',
    agreement_template_path VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, name)
);

-- Portfolio roles: per-portfolio RBAC (replaces global OWNER/STAFF/LENDER)
CREATE TABLE portfolio_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,  -- true = Admin, Finance, etc.
    permissions JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

-- Portfolio members: who can access what portfolio, with what role
CREATE TABLE portfolio_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    portfolio_role_id UUID NOT NULL REFERENCES portfolio_roles(id),
    invited_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, user_id)
);

-- Loan movement audit trail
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
-- Scope lenders and loans to portfolios
ALTER TABLE investors ADD COLUMN portfolio_id UUID REFERENCES portfolios(id);
ALTER TABLE investors ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE loans ADD COLUMN portfolio_id UUID REFERENCES portfolios(id);
ALTER TABLE loans ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT false;

-- Scope tasks to portfolios
ALTER TABLE tasks ADD COLUMN portfolio_id UUID REFERENCES portfolios(id);

-- Invite tokens include portfolio context
ALTER TABLE users ADD COLUMN invited_to_portfolio_id UUID REFERENCES portfolios(id);

-- Portfolio limits on subscription plans
ALTER TABLE subscription_plans ADD COLUMN max_portfolios INT NOT NULL DEFAULT 1;
ALTER TABLE subscription_plans ADD COLUMN max_lenders_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN max_loans_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN max_members_per_portfolio INT;
ALTER TABLE subscription_plans ADD COLUMN cross_portfolio_reporting BOOLEAN NOT NULL DEFAULT false;

-- Remove onboarding fields from tenants (no longer needed)
ALTER TABLE tenants DROP COLUMN IF EXISTS onboarding_completed;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_mode;
ALTER TABLE tenants DROP COLUMN IF EXISTS auto_send_agreement;
ALTER TABLE tenants DROP COLUMN IF EXISTS allow_external_upload;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_file_name;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_file_path;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_uploaded_at;
```

### Default portfolio roles (seeded per portfolio)

| Role | System | Permissions |
|------|--------|------------|
| Admin | Yes | Full control: settings, members, all data, delete portfolio |
| Finance | Yes | View/edit loans, record payments, view reports, export data |
| Loan Officer | Yes | Create/edit loans, manage lenders, record payments, manage tasks |
| Auditor | Yes | Read-only: all data, reports, audit trail |
| Viewer | Yes | Read-only: dashboard, loan list |

Custom roles can be added per portfolio. System roles cannot be deleted.

---

## 3. Backend Architecture

### New services

| Service | Purpose |
|---------|---------|
| `PortfolioService` | CRUD, create default portfolio, archive, delete |
| `PortfolioMemberService` | Invite, remove, change role, transfer ownership |
| `PortfolioRoleService` | Seed system roles, create custom roles |
| `SampleDataService` | Populate default portfolio with realistic sample data |
| `PortfolioSettingsService` | Update branding, currency, agreement config per portfolio |
| `LoanMovementService` | Move loans between portfolios with validation and audit |

### New controllers

| Controller | Base Path |
|-----------|-----------|
| `PortfolioController` | `/api/v1/portfolios` |
| `PortfolioMemberController` | `/api/v1/portfolios/{id}/members` |
| `PortfolioSettingsController` | `/api/v1/portfolios/{id}/settings` |

### Refactored services (portfolio-scoped)

Every service that queries lenders, loans, tasks, documents, or payments adds a `portfolioId` parameter:

```kotlin
// Before
fun getLoans(tenantId: UUID, ...) = loanRepository.findByTenantId(tenantId, ...)

// After
fun getLoans(tenantId: UUID, portfolioId: UUID, ...) =
    loanRepository.findByTenantIdAndPortfolioId(tenantId, portfolioId, ...)
```

Affected: `LenderService`, `LoanService`, `PaymentService`, `TaskService`, `DocumentService`, `DashboardService`, `ReportService`, `ReportDataService`.

### API structure

```
# Portfolio management
GET    /api/v1/portfolios                              List user's portfolios
POST   /api/v1/portfolios                              Create portfolio
GET    /api/v1/portfolios/:id                          Get portfolio
PUT    /api/v1/portfolios/:id                          Update portfolio
DELETE /api/v1/portfolios/:id                          Delete/archive portfolio

# Portfolio members
GET    /api/v1/portfolios/:id/members                  List members
POST   /api/v1/portfolios/:id/members/invite           Invite member
DELETE /api/v1/portfolios/:id/members/:userId           Remove member
PATCH  /api/v1/portfolios/:id/members/:userId/role     Change role
POST   /api/v1/portfolios/:id/members/transfer-owner   Transfer ownership

# Portfolio setup (optional wizard)
POST   /api/v1/portfolios/:id/setup/branding           Logo + brand color
POST   /api/v1/portfolios/:id/setup/agreement          Agreement template
POST   /api/v1/portfolios/:id/setup/roles              Custom roles

# Portfolio-scoped data
GET    /api/v1/portfolios/:id/lenders                  Lenders in portfolio
GET    /api/v1/portfolios/:id/loans                    Loans in portfolio
GET    /api/v1/portfolios/:id/tasks                    Tasks in portfolio
GET    /api/v1/portfolios/:id/dashboard                Portfolio dashboard
GET    /api/v1/portfolios/:id/reports                  Portfolio reports

# Cross-portfolio
GET    /api/v1/portfolios/consolidated/dashboard       Rollup across all portfolios
GET    /api/v1/portfolios/consolidated/calendar         Unified repayment calendar

# Loan movement
POST   /api/v1/portfolios/:id/loans/:loanId/move       Move loan to another portfolio
POST   /api/v1/portfolios/:id/loans/move-batch          Move multiple loans
```

### Signup flow

```kotlin
fun signup(request: SignupRequest): SignupResponse {
    val tenant = createTenant(request)
    val user = createUser(request, tenant.id)
    val portfolio = portfolioService.createDefault(tenant.id, user.id, user.fullName)
    sampleDataService.populate(portfolio)
    otpService.sendOtp(user)
    syncToIam(tenant, user)  // Until v1.2.3 SPI removes this
    return SignupResponse(user, tenant, portfolio)
}
```

### Post-login routing (backend provides destination)

```kotlin
fun getLoginDestination(userId: UUID): LoginDestination {
    val memberships = portfolioMemberRepository.findByUserId(userId)
    return when {
        memberships.isEmpty() -> LoginDestination("/portfolios/create")
        memberships.size == 1 -> LoginDestination("/portfolios/${memberships[0].portfolioId}/dashboard")
        else -> LoginDestination("/portfolios")  // Switcher
    }
}
```

---

## 4. Frontend Architecture

### New stores

```typescript
// stores/portfolio.store.ts
interface PortfolioStore {
  portfolios: Portfolio[]
  activePortfolioId: string | null  // null = consolidated view
  setActive: (id: string | null) => void
  fetch: () => Promise<void>
}
```

### Route structure

```
/                               Landing / Login
/signup                         Signup
/invite/:token                  Accept invite
/portfolios                     All Portfolios (switcher + consolidated dashboard)
/portfolios/create              Create new portfolio
/portfolios/:id/dashboard       Portfolio dashboard
/portfolios/:id/lenders         Portfolio lenders
/portfolios/:id/lenders/new     Create lender
/portfolios/:id/lenders/:lid    Lender detail
/portfolios/:id/loans           Portfolio loans
/portfolios/:id/loans/new       Create loan
/portfolios/:id/loans/:lid      Loan detail
/portfolios/:id/tasks           Portfolio tasks
/portfolios/:id/reports         Portfolio reports
/portfolios/:id/settings        Portfolio settings (members, roles, branding)
/portfolios/:id/setup           Optional setup wizard
/account                        User account (cross-portfolio)
/billing                        Subscription/billing (tenant-level)
```

### Portfolio switcher

Lives in the sidebar header. Shows:
- Current portfolio name with dropdown arrow
- "All Portfolios" option (consolidated view)
- List of user's portfolios with role badges
- "Create New Portfolio" link (if plan allows)
- "Manage Portfolios" link

Switching invalidates all TanStack Query data and updates the URL.

### Components to remove

- `OnboardingPage` + all 6 step components
- `OwnerRoute` guard (replaced by portfolio role check)
- `onboardingCompleted` logic in `ProtectedRoute`
- Tenant-level settings that move to portfolio (branding, agreement)

### Components to add

- `PortfolioSwitcher` (sidebar dropdown)
- `SampleDataBanner` (dismissible on sample portfolios)
- `CreatePortfolioPage` (name, currency, type + optional wizard)
- `PortfolioSettingsPage` (members, roles, branding, agreement)
- `ConsolidatedDashboard` (all-portfolios rollup)
- `LoanMoveDialog` (move loan between portfolios)

---

## 5. Stakeholder Improvements (from both specs)

### For the borrower
1. **Zero-friction onboarding** — sample data instead of 6-step wizard
2. **Portfolio health comparison** — side-by-side per-portfolio health scores
3. **Cross-portfolio repayment calendar** — unified "what's due when" view
4. **Batch loan move** — restructure multiple loans at once
5. **Portfolio cloning** — copy structure from existing portfolio for new business

### For lenders
6. **Portfolio-scoped view** — lender sees only their loans in the portfolio they're granted access to
7. **Movement notification** — notified when their loan moves between portfolios
8. **Per-portfolio statement** — download statement for one business, not all

### For team members
9. **Per-portfolio roles** — Finance role in restaurant portfolio, Auditor in investment club
10. **Portfolio-scoped tasks and notifications** — see only what's relevant to your portfolio
11. **Role-appropriate dashboards** — Finance sees payment metrics, Loan Officer sees pipeline

### For the platform
12. **Portfolio-level audit trail** — "what happened in the restaurant portfolio"
13. **Archived portfolios** — soft-delete with data retention
14. **Plan enforcement per portfolio** — limits on lenders, loans, members per portfolio

---

## 6. Pricing

| Feature | Starter | Pro | Enterprise |
|---------|---------|-----|-----------|
| Portfolios | 1 | 3 | Unlimited |
| Lenders per portfolio | 1 | 3 | Unlimited |
| Loans per portfolio | 1 | 3 | Unlimited |
| Members per portfolio | 1 | 2 | Unlimited |
| Cross-portfolio reporting | No | Yes | Yes |
| Loan movement | No | Yes | Yes |
| Custom roles | No | No | Yes |
| Portfolio branding | No | No | Yes |

Starter tier effectively hides portfolios: 1 portfolio, no switcher, no management page.

---

## 7. Dependencies

| Dependency | Status | Impact |
|-----------|--------|--------|
| IAM plugin v1.2.3 (Tenant/User Provider SPI) | Pending fix request | Needed to remove IAM table sync hacks. Can proceed without — native SQL workaround in place. |
| IAM role mapping | Designed | Portfolio roles map to IAM resources + actions. Implement when IAM permissions are fully configured. |
| Redis | Running | Already set up from IAM migration Sprint 1. Used for permission caching. |
