# Loan Portfolios — Sprint Plan

**Date**: 2026-03-28
**Reference**: [Implementation Guide](./loan-portfolios-implementation.md)
**Estimation**: 6 sprints, ~6-8 weeks total
**Branch**: `feat/loan-portfolios`

---

## Sprint 1: Data Model & Entity Foundation

**Goal**: Portfolio entity, members table, migrations, and default portfolio creation.

| # | Task | Commit Message |
|---|------|---------------|
| 1.1 | Create Flyway migration: `portfolios` table with indexes | `feat(db): create portfolios table (V53)` |
| 1.2 | Create Flyway migration: `portfolio_members` table | `feat(db): create portfolio_members table (V54)` |
| 1.3 | Create Flyway migration: add `portfolio_id` to `investors` and `loans` (nullable) | `feat(db): add portfolio_id to investors and loans (V55)` |
| 1.4 | Create Flyway migration: update `subscription_plans` with portfolio limits | `feat(db): add portfolio limits to subscription_plans (V56)` |
| 1.5 | Create `Portfolio` entity + `PortfolioMember` entity + enums | `feat(entity): add Portfolio and PortfolioMember entities` |
| 1.6 | Create `PortfolioRepository` + `PortfolioMemberRepository` | `feat(repo): add Portfolio and PortfolioMember repositories` |
| 1.7 | Create Flyway migration: default portfolio for existing tenants + backfill `portfolio_id` | `feat(db): migrate existing data to default portfolios (V57)` |
| 1.8 | Create Flyway migration: make `portfolio_id` NOT NULL after backfill | `feat(db): enforce portfolio_id NOT NULL (V58)` |
| 1.9 | Update `Lender` and `Loan` entities with `portfolio` relationship | `feat(entity): add portfolio relationship to Lender and Loan` |
| 1.10 | Write integration test: verify migration creates default portfolios | `test(db): verify default portfolio migration` |

**Exit criteria**: Database schema supports portfolios. Existing data migrated to default portfolios. Entities compile. `./gradlew compileKotlin` passes.

---

## Sprint 2: Portfolio CRUD & Membership Service

**Goal**: Create, read, update, archive portfolios. Manage members.

| # | Task | Commit Message |
|---|------|---------------|
| 2.1 | Create `PortfolioService` — CRUD operations, validation, plan enforcement | `feat(service): add PortfolioService with CRUD and plan limits` |
| 2.2 | Create `PortfolioMemberService` — invite, remove, change role, transfer ownership | `feat(service): add PortfolioMemberService` |
| 2.3 | Update `PlanEnforcementService` — portfolio count, per-portfolio lender/loan limits | `feat(service): add portfolio limit enforcement` |
| 2.4 | Create `PortfolioController` — CRUD endpoints under `/api/v1/portfolios` | `feat(controller): add PortfolioController` |
| 2.5 | Create `PortfolioMemberController` — member management endpoints | `feat(controller): add PortfolioMemberController` |
| 2.6 | Create DTOs: `CreatePortfolioRequest`, `UpdatePortfolioRequest`, `PortfolioResponse`, `PortfolioMemberResponse` | `feat(dto): add Portfolio request/response DTOs` |
| 2.7 | Create `PortfolioMapper` — entity ↔ DTO conversion | `feat(mapper): add PortfolioMapper` |
| 2.8 | Write unit tests: PortfolioService (CRUD, validation, plan limits) | `test(service): add PortfolioService unit tests` |
| 2.9 | Write unit tests: PortfolioMemberService (invite, role change, ownership transfer) | `test(service): add PortfolioMemberService unit tests` |

**Exit criteria**: Portfolios can be created, updated, archived. Members can be invited with roles. Plan limits enforced. All tests pass.

---

## Sprint 3: Portfolio-Scoped Data Access

**Goal**: All lender/loan queries filter by portfolio_id. Services accept portfolio context.

| # | Task | Commit Message |
|---|------|---------------|
| 3.1 | Create `PortfolioContext` (ThreadLocal, similar to TenantContext) | `feat(context): add PortfolioContext for portfolio-scoped requests` |
| 3.2 | Update `LenderRepository` — add portfolio-scoped query methods | `feat(repo): add portfolio-scoped lender queries` |
| 3.3 | Update `LoanRepository` — add portfolio-scoped query methods | `feat(repo): add portfolio-scoped loan queries` |
| 3.4 | Update `LenderService` — accept portfolioId, scope creates/reads | `refactor(service): scope LenderService to portfolio` |
| 3.5 | Update `LoanService` — accept portfolioId, scope creates/reads | `refactor(service): scope LoanService to portfolio` |
| 3.6 | Update `LenderController` — extract portfolioId from path, pass to service | `refactor(controller): scope LenderController to portfolio` |
| 3.7 | Update `LoanController` — extract portfolioId from path, pass to service | `refactor(controller): scope LoanController to portfolio` |
| 3.8 | Update `DocumentService` — scope KYC/loan documents to portfolio | `refactor(service): scope DocumentService to portfolio` |
| 3.9 | Update `PaymentController` + `PaymentService` — portfolio scoping | `refactor(service): scope PaymentService to portfolio` |
| 3.10 | Create legacy route redirects: `/api/v1/lenders` → default portfolio | `feat(controller): add legacy route compatibility` |
| 3.11 | Write tests: verify portfolio isolation (lender in portfolio A not visible in B) | `test(service): verify portfolio data isolation` |

**Exit criteria**: All data queries respect portfolio_id. Creating a lender in portfolio A doesn't appear in portfolio B. Legacy routes still work.

---

## Sprint 4: Portfolio Dashboard & Reports

**Goal**: Per-portfolio and consolidated dashboard analytics.

| # | Task | Commit Message |
|---|------|---------------|
| 4.1 | Update `DashboardService.getAdminDashboard` — accept optional portfolioId | `refactor(dashboard): add portfolio-scoped admin dashboard` |
| 4.2 | Create `DashboardService.getConsolidatedDashboard` — cross-portfolio rollup | `feat(dashboard): add consolidated cross-portfolio dashboard` |
| 4.3 | Update `DashboardController` — portfolio and consolidated endpoints | `refactor(controller): add portfolio dashboard endpoints` |
| 4.4 | Update `ReportDataService` — portfolio-scoped reports | `refactor(reports): scope report data to portfolio` |
| 4.5 | Update `ReportService` — portfolio-scoped export generation | `refactor(reports): scope report exports to portfolio` |
| 4.6 | Add portfolio comparison widget data: health score per portfolio | `feat(dashboard): add portfolio comparison metrics` |
| 4.7 | Add consolidated calendar endpoint | `feat(dashboard): add consolidated repayment calendar` |
| 4.8 | Update `NotificationScheduler` — include portfolio name in notifications | `feat(scheduler): add portfolio context to notifications` |
| 4.9 | Write tests: dashboard with 2 portfolios returns correct isolated metrics | `test(dashboard): verify portfolio-scoped metrics` |

**Exit criteria**: Dashboard shows per-portfolio or consolidated data. Reports are portfolio-scoped. Notifications indicate portfolio.

---

## Sprint 5: Loan Movement & Archiving

**Goal**: Move loans between portfolios. Archive portfolios.

| # | Task | Commit Message |
|---|------|---------------|
| 5.1 | Create `LoanMovement` entity + `LoanMovementRepository` | `feat(entity): add LoanMovement for cross-portfolio transfers` |
| 5.2 | Create `LoanMovementService` — validate preconditions, execute move, audit | `feat(service): add LoanMovementService` |
| 5.3 | Add move endpoint: `POST /api/v1/portfolios/{id}/loans/{loanId}/move` | `feat(controller): add loan move endpoint` |
| 5.4 | Implement portfolio archiving in `PortfolioService` | `feat(service): add portfolio archiving` |
| 5.5 | Add archive guard: reject create/update operations on archived portfolios | `feat(service): enforce archived portfolio read-only` |
| 5.6 | Add batch loan move support | `feat(service): add batch loan move` |
| 5.7 | Write tests: loan move validates preconditions, preserves history | `test(service): verify loan movement` |
| 5.8 | Write tests: archived portfolio rejects mutations | `test(service): verify archive enforcement` |

**Exit criteria**: Loans can be moved between portfolios with full audit trail. Archived portfolios are read-only. Batch move works.

---

## Sprint 6: Frontend — Portfolio Switcher, Context, Routes

**Goal**: Portfolio switcher in sidebar. All pages respect portfolio context.

| # | Task | Commit Message |
|---|------|---------------|
| 6.1 | Create `portfolio.store.ts` — portfolio list, active selection | `feat(frontend): add portfolio store` |
| 6.2 | Create `PortfolioSwitcher` component in Sidebar | `feat(frontend): add PortfolioSwitcher dropdown` |
| 6.3 | Create portfolio API module (`api/portfolios.api.ts`) | `feat(frontend): add portfolio API client` |
| 6.4 | Update route structure: `/portfolios/:id/dashboard`, etc. | `refactor(frontend): add portfolio-scoped routes` |
| 6.5 | Update API client: add `X-Portfolio-Id` header from portfolio store | `refactor(frontend): add portfolio context to API client` |
| 6.6 | Create "All Portfolios" consolidated dashboard page | `feat(frontend): add consolidated portfolios dashboard` |
| 6.7 | Create portfolio management page (CRUD, members, settings) | `feat(frontend): add portfolio management page` |
| 6.8 | Update lender/loan list pages to show portfolio context | `refactor(frontend): scope data pages to portfolio` |
| 6.9 | Create portfolio creation modal/page | `feat(frontend): add create portfolio flow` |
| 6.10 | Update tenant.store.ts — per-portfolio usage tracking | `refactor(frontend): update usage tracking for portfolios` |
| 6.11 | Add loan move UI (dialog in loan detail page) | `feat(frontend): add loan move dialog` |
| 6.12 | Frontend build verification + type check | `test(frontend): verify portfolio integration builds clean` |

**Exit criteria**: Portfolio switcher works. All data pages respect active portfolio. Consolidated view shows rollup. Loan move UI functional.

---

## Sprint Summary

| Sprint | Duration | Focus | Key Risk |
|--------|----------|-------|----------|
| 1 | 5-6 days | Data model + migration | Existing data backfill |
| 2 | 4-5 days | Portfolio CRUD + membership | Plan enforcement logic |
| 3 | 5-7 days | Portfolio-scoped queries (biggest sprint) | Every service/controller touched |
| 4 | 4-5 days | Dashboard + reports | Aggregation performance |
| 5 | 3-4 days | Loan movement + archiving | Move precondition validation |
| 6 | 5-7 days | Frontend integration | Route restructuring |

**Total**: ~26-34 working days (~6-8 weeks)

---

## IAM Integration Notes

Portfolio roles (Owner, Admin, Editor, Viewer, Lender) map to IAM's resource+action model:

```
IAM Resource: "portfolio:{portfolioId}"
IAM Actions per role:
  OWNER:  manage_settings, manage_members, delete, all_data
  ADMIN:  manage_members, all_data
  EDITOR: create_loans, record_payments, upload_documents
  VIEWER: read_data
  LENDER: read_own_loans
```

Register portfolio as a dynamic IAM resource when created. Assign IAM permissions to users when they join a portfolio. This integrates with the IAM migration completed in Sprints 1-7.

---

## Migration Strategy

1. **V57 creates default portfolios** — one per tenant, named "[Tenant]'s Portfolio"
2. **V57 backfills portfolio_id** — all existing lenders and loans get the default portfolio
3. **V58 enforces NOT NULL** — after backfill, portfolio_id becomes mandatory
4. **Starter users see no change** — they have 1 portfolio (the default), everything works as before
5. **Pro/Enterprise users can create additional portfolios** — progressive disclosure

The Starter tier effectively hides portfolios: 1 portfolio max, no switcher shown, no portfolio management page. The feature only becomes visible at Pro tier.
