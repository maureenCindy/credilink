# Portfolio Architecture — Sprints 1-5 Notes

**Date**: 2026-03-28
**Branch**: `feat/portfolio-architecture`

---

## Commits

| Sprint | Hash | Message |
|--------|------|---------|
| 1 | `119f7b7` | Data model, entities, roles, migrations (V53-V58) |
| 2 | `d509eb2` | PortfolioService, SampleDataService, PlanEnforcement |
| 3 | `7afae69` | Signup refactor, onboarding removal, PortfolioController |
| 4 | `9951c40` | Portfolio-scoped repository queries |
| 5 | `cec3a19` | LoanMovementService, archive, repayment count |

---

## What Was Built

### Data model (6 migrations, 4 entities, 3 enums)
- `portfolios`, `portfolio_roles`, `portfolio_members`, `loan_movements` tables
- `portfolio_id` + `is_sample` on investors, loans, tasks
- Portfolio limits on subscription plans
- Dropped onboarding columns from tenants

### Services
- **PortfolioService**: CRUD, default portfolio creation, archive/delete
- **PortfolioRoleSeeder**: Seeds 5 system roles (Admin, Finance, Loan Officer, Auditor, Viewer) with granular permission maps
- **SampleDataService**: 3 lenders, 3 loans (active/matured/draft), repayment schedules
- **LoanMovementService**: Single + batch loan transfer with validation and audit
- **PlanEnforcementService**: Portfolio count limits per plan tier

### Controllers
- **PortfolioController**: CRUD, list portfolios, login-destination endpoint

### Signup flow (refactored)
```
Signup → Create tenant + user → Create default portfolio → Seed sample data → Send OTP
```

### Onboarding (removed)
- OnboardingService deleted
- OnboardingController deleted
- Onboarding fields dropped from Tenant entity
- Agreement templates moved to portfolio scope

---

## What Remains (Sprints 6-8)

| Sprint | Focus | Status |
|--------|-------|--------|
| 6 | Portfolio setup wizard (branding, agreement, custom roles) | Ready |
| 7 | Frontend (switcher, routes, remove onboarding UI) | Ready |
| 8 | Cleanup (remove old Role enum, StaffGroup, PermissionRegistry) | Depends on 7 |

---

## Key Decisions

- **Tenant stays as billing container** — users think in portfolios, tenant is invisible
- **Roles are per-portfolio** — Admin/Finance/Loan Officer/Auditor/Viewer replace global OWNER/STAFF/LENDER
- **Sample data replaces onboarding** — zero-step setup, users explore immediately
- **Agreement templates moved to portfolio level** — each portfolio can have its own template
