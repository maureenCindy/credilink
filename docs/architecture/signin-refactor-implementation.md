# Sign-in & Onboarding Refactor — Implementation Guide

**Date**: 2026-03-28
**Spec**: [signin-architecture.md](./signin-architecture.md)
**Context**: Clean refactor — no migration concerns, fresh start assumed

---

## 1. What Changes

### Current flow
```
Signup → Create Tenant → Create OWNER user → Onboarding (6 steps) → Dashboard
Invite → Accept → Create STAFF user → Dashboard
```

### New flow
```
Signup → Create User → Create Default Portfolio (with sample data) → Dashboard
Invite → Accept → Land in invited Portfolio → Dashboard
Any user → Create additional Portfolios (setup wizard) → Portfolio switcher
```

The key shifts:
- **Tenant becomes invisible** — users think in Portfolios, not tenants. A tenant is just the billing/account container.
- **Onboarding is replaced by sample data** — no 6-step wizard. Users learn by exploring a pre-populated portfolio.
- **Roles are per-portfolio, not per-tenant** — same user can be Admin in one portfolio and Viewer in another.
- **The setup wizard is optional and per-portfolio** — not a mandatory onboarding gate.

---

## 2. Architectural Decisions

### D1: Tenant stays, but becomes a billing container

The `tenants` table remains as the subscription/billing entity. But users never see "tenant" in the UI. The signup creates a tenant silently, then immediately creates a default portfolio within it. The tenant holds: subscription tier, billing transactions, plan limits.

### D2: Portfolios are the primary context

Every screen operates within a portfolio context. The sidebar shows a portfolio switcher. URLs contain the portfolio ID. API calls are scoped to portfolio. The "All Portfolios" consolidated view is just another context option in the switcher.

### D3: Roles are portfolio-scoped, not global

**Default portfolio roles** (created with every portfolio):

| Role | Permissions |
|------|------------|
| **Admin** | Full control: settings, members, data, delete portfolio |
| **Finance** | View/edit loans, record payments, view reports, export |
| **Loan Officer** | Create/edit loans, manage lenders, record payments |
| **Auditor** | Read-only access to all data, reports, and audit trail |
| **Viewer** | Read-only dashboard and loan list |

Custom roles can be created per portfolio via the setup wizard. The old `OWNER`/`STAFF`/`LENDER` enum is retired.

### D4: Sample data makes onboarding unnecessary

The default portfolio comes pre-populated with:
- 2-3 sample lenders (with realistic names, masked bank details)
- 3-5 sample loans (different statuses: ACTIVE, MATURED, DRAFT)
- Sample repayment schedules (some paid, some overdue)
- Sample documents and tasks

A dismissible banner says: *"This is a sample portfolio. Explore features, then create your own or delete this one."*

The 6-step onboarding wizard is removed entirely. The setup wizard (for new portfolios) is optional and covers: name, currency, branding, agreement template, team roles.

### D5: Invite flow lands in portfolio context

When a user is invited to a portfolio, the invite link contains the portfolio ID. On acceptance:
- If user has no account → create account, skip default portfolio, land in invited portfolio
- If user has account → add portfolio membership, redirect to invited portfolio

---

## 3. Data Model Changes

### Remove / deprecate

```
-- Remove onboarding fields from tenants
ALTER TABLE tenants DROP COLUMN IF EXISTS onboarding_completed;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_mode;
ALTER TABLE tenants DROP COLUMN IF EXISTS auto_send_agreement;
ALTER TABLE tenants DROP COLUMN IF EXISTS allow_external_upload;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_file_name;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_file_path;
ALTER TABLE tenants DROP COLUMN IF EXISTS agreement_template_uploaded_at;
ALTER TABLE tenants DROP COLUMN IF EXISTS task_reminder_days_before;

-- Deprecate staff_groups (replaced by portfolio roles)
-- Keep table for reference but stop using it
```

### New / modify

```sql
-- Portfolios (from loan-portfolios spec, already designed)
-- Add: is_sample BOOLEAN DEFAULT false (marks the auto-created sample portfolio)
-- Add: branding fields from what was on tenant
ALTER TABLE portfolios ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE portfolios ADD COLUMN brand_color VARCHAR(20);
ALTER TABLE portfolios ADD COLUMN logo_url VARCHAR(500);
ALTER TABLE portfolios ADD COLUMN agreement_mode VARCHAR(20) DEFAULT 'NONE';
ALTER TABLE portfolios ADD COLUMN agreement_template_path VARCHAR(500);

-- Portfolio roles (replaces global OWNER/STAFF/LENDER)
CREATE TABLE portfolio_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    portfolio_id UUID NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT false,
    permissions JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(portfolio_id, name)
);

-- Update portfolio_members to reference portfolio_roles
ALTER TABLE portfolio_members ADD COLUMN portfolio_role_id UUID REFERENCES portfolio_roles(id);
-- Eventually drop the varchar 'role' column after migration

-- Sample data flag on lenders/loans
ALTER TABLE investors ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE loans ADD COLUMN is_sample BOOLEAN NOT NULL DEFAULT false;

-- Invite tokens scoped to portfolio
ALTER TABLE users ADD COLUMN invited_to_portfolio_id UUID REFERENCES portfolios(id);
```

---

## 4. Backend Changes

### Signup flow (TenantService → refactored)

```kotlin
fun signup(request: SignupRequest): SignupResponse {
    // 1. Create tenant (billing container)
    val tenant = createTenant(request.orgName, request.email)

    // 2. Create user
    val user = createUser(request, tenant.id)

    // 3. Create default portfolio with sample data
    val portfolio = portfolioService.createDefaultPortfolio(
        tenantId = tenant.id,
        ownerId = user.id,
        ownerName = "${request.firstName} ${request.lastName}"
    )

    // 4. Populate sample data
    sampleDataService.populate(portfolio.id, tenant.id)

    // 5. Send OTP for login
    otpService.sendOtp(user)

    return SignupResponse(user, tenant, portfolio)
}
```

### SampleDataService (new)

```kotlin
@Service
class SampleDataService {
    fun populate(portfolioId: UUID, tenantId: UUID) {
        // Create sample lenders
        val lender1 = createSampleLender(portfolioId, tenantId, "Acme Capital", "John Smith")
        val lender2 = createSampleLender(portfolioId, tenantId, "Metro Finance", "Sarah Chen")

        // Create sample loans (various statuses)
        val loan1 = createSampleLoan(portfolioId, tenantId, lender1, LoanStatus.ACTIVE, ...)
        val loan2 = createSampleLoan(portfolioId, tenantId, lender2, LoanStatus.MATURED, ...)
        val loan3 = createSampleLoan(portfolioId, tenantId, lender1, LoanStatus.DRAFT, ...)

        // Create repayment schedules with some payments
        createSampleRepayments(loan1, paid = 3, overdue = 1)
        createSampleRepayments(loan2, paid = 12, overdue = 0)

        // Create sample tasks
        createSampleTasks(portfolioId, tenantId, loan1)
    }
}
```

### Portfolio setup wizard (optional, per-portfolio)

```
POST /api/v1/portfolios/{id}/setup/branding     — logo, brand color
POST /api/v1/portfolios/{id}/setup/agreement     — template upload
POST /api/v1/portfolios/{id}/setup/roles         — custom roles
POST /api/v1/portfolios/{id}/setup/complete      — mark setup done
```

These are optional — user can skip all of them and configure later via portfolio settings.

### Invite flow (updated)

```kotlin
fun inviteToPortfolio(portfolioId: UUID, email: String, roleId: UUID): InviteToken {
    // 1. Generate invite token with portfolioId embedded
    // 2. Send invite email with link: /invite/{token}
    // 3. On acceptance:
    //    - If new user: create account, add to portfolio with role
    //    - If existing user: add portfolio membership with role
    //    - Redirect to portfolio dashboard
}
```

### Post-login routing (updated)

```kotlin
fun getPostLoginDestination(user: User): String {
    val memberships = portfolioMemberRepository.findByUserId(user.id)
    if (memberships.isEmpty()) {
        // Should never happen — signup always creates a portfolio
        return "/portfolios/create"
    }
    if (memberships.size == 1) {
        return "/portfolios/${memberships[0].portfolioId}/dashboard"
    }
    // Multiple portfolios — show switcher
    return "/portfolios"
}
```

---

## 5. Frontend Changes

### Remove

- `OnboardingPage.tsx` and all step components (WelcomeStep, WorkspaceStep, AgreementStep, StaffGroupsStep, InviteStaffStep, CompleteStep)
- `OwnerRoute.tsx` (replaced by portfolio role checks)
- `onboarding` route and redirect logic
- `onboardingCompleted` checks in `ProtectedRoute`
- `tenant.store.ts` usage tracking (moves to portfolio-level)

### New components

- `PortfolioSwitcher` — dropdown in sidebar header
- `PortfolioSetupWizard` — optional setup flow (branding, agreement, roles)
- `SampleDataBanner` — dismissible banner on sample portfolios
- `PortfolioSettingsPage` — settings per portfolio (members, roles, branding)
- `CreatePortfolioPage` — create new portfolio form

### Route structure

```
/                                    → Landing / Login
/signup                              → Signup form
/invite/:token                       → Accept invite
/portfolios                          → All Portfolios view (switcher/consolidated)
/portfolios/:id/dashboard            → Portfolio dashboard
/portfolios/:id/lenders              → Lenders in this portfolio
/portfolios/:id/loans                → Loans in this portfolio
/portfolios/:id/tasks                → Tasks in this portfolio
/portfolios/:id/reports              → Reports for this portfolio
/portfolios/:id/settings             → Portfolio settings (members, roles, branding)
/portfolios/:id/setup                → Optional setup wizard
/account                             → User account settings (cross-portfolio)
/billing                             → Subscription management (tenant-level)
```

### Post-login routing (frontend)

```typescript
function getPostLoginPath(memberships: PortfolioMembership[]): string {
  if (memberships.length === 0) return '/portfolios/create'
  if (memberships.length === 1) return `/portfolios/${memberships[0].portfolioId}/dashboard`
  return '/portfolios'  // Show switcher
}
```

---

## 6. What Gets Simpler

| Before | After |
|--------|-------|
| 6-step onboarding wizard | Sample data (zero steps) |
| Global OWNER/STAFF/LENDER roles | Per-portfolio roles (Admin, Finance, Loan Officer, Auditor, custom) |
| Tenant-level settings | Portfolio-level settings |
| Flat data model (all loans in one list) | Portfolio-scoped data |
| `onboardingCompleted` flag + redirect logic | No onboarding flag — portfolios are always ready |
| Staff groups with JSON permissions | Portfolio roles with IAM integration |
| `OwnerRoute` + `PermissionRoute` + `ProtectedRoute` | Single `PortfolioRoute` that checks portfolio membership + role |

---

## 7. What This Depends On

| Dependency | Status | Notes |
|-----------|--------|-------|
| Portfolio entity + tables | Designed (loan-portfolios-implementation.md) | Core data model |
| IAM plugin v1.2.3 (Tenant/User Provider SPI) | Pending | Needed to remove IAM table sync hacks |
| IAM role-to-portfolio mapping | Designed | Portfolio roles → IAM resources+actions |
| Frontend portfolio store | Designed | Zustand store for active portfolio |
