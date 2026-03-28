# Portfolio Architecture — Unified Sprint Plan

**Date**: 2026-03-28
**Combines**: Loan Portfolios + Signin Refactor
**Supersedes**: `loan-portfolios-sprints.md`, `signin-refactor-sprints.md`
**Branch**: `feat/portfolio-architecture`
**Estimation**: 8 sprints, ~7-9 weeks

---

## Sprint 1: Data Model & Portfolio Roles

**Goal**: All new tables created. Default roles seeded per portfolio.

| # | Task | Commit Message |
|---|------|---------------|
| 1.1 | Flyway: `portfolios` table (with is_sample, branding, agreement fields) | `feat(db): create portfolios table` |
| 1.2 | Flyway: `portfolio_roles` table (system + custom roles) | `feat(db): create portfolio_roles table` |
| 1.3 | Flyway: `portfolio_members` table (user + role per portfolio) | `feat(db): create portfolio_members table` |
| 1.4 | Flyway: `loan_movements` table (audit trail for loan transfers) | `feat(db): create loan_movements table` |
| 1.5 | Flyway: add `portfolio_id`, `is_sample` to investors, loans, tasks | `feat(db): add portfolio_id to investors, loans, tasks` |
| 1.6 | Flyway: add portfolio limits to subscription_plans | `feat(db): add portfolio limits to subscription_plans` |
| 1.7 | Flyway: drop onboarding columns from tenants | `feat(db): drop onboarding columns from tenants` |
| 1.8 | Flyway: update subscription plan seed data with portfolio limits | `feat(db): seed portfolio limits in subscription plans` |
| 1.9 | Create entities: `Portfolio`, `PortfolioRole`, `PortfolioMember`, `LoanMovement` | `feat(entity): add portfolio entities` |
| 1.10 | Create enums: `PortfolioStatus`, `PortfolioType`, `PortfolioRoleName` | `feat(enum): add portfolio enums` |
| 1.11 | Create repositories for all portfolio entities | `feat(repo): add portfolio repositories` |
| 1.12 | Create `PortfolioRoleSeeder` — seeds 5 system roles on portfolio creation | `feat(service): add portfolio role seeder` |
| 1.13 | Tests: role seeder, entity validation | `test: verify portfolio role seeder and entities` |

---

## Sprint 2: Portfolio CRUD & Sample Data

**Goal**: Create, list, update, archive, delete portfolios. Sample data service.

| # | Task | Commit Message |
|---|------|---------------|
| 2.1 | Create `PortfolioService` — CRUD, plan enforcement, default portfolio creation | `feat(service): add PortfolioService` |
| 2.2 | Create `PortfolioMemberService` — invite, remove, change role, transfer ownership | `feat(service): add PortfolioMemberService` |
| 2.3 | Create `SampleDataService` — generates lenders, loans, repayments, tasks | `feat(service): add SampleDataService for sample portfolios` |
| 2.4 | Create `PortfolioController` — CRUD endpoints | `feat(controller): add PortfolioController` |
| 2.5 | Create `PortfolioMemberController` — member management endpoints | `feat(controller): add PortfolioMemberController` |
| 2.6 | Create DTOs: portfolio requests, responses, member DTOs | `feat(dto): add portfolio DTOs` |
| 2.7 | Create `PortfolioMapper` — entity to DTO conversion | `feat(mapper): add PortfolioMapper` |
| 2.8 | Update `PlanEnforcementService` — portfolio count + per-portfolio limits | `refactor(plans): add portfolio-aware enforcement` |
| 2.9 | Tests: PortfolioService CRUD, SampleDataService, plan limits | `test: verify portfolio CRUD, sample data, and plan limits` |

---

## Sprint 3: Signup & Invite Refactor

**Goal**: Signup creates default portfolio with sample data. Invite flow is portfolio-scoped.

| # | Task | Commit Message |
|---|------|---------------|
| 3.1 | Refactor `TenantService.signup` — create tenant + user + default portfolio + sample data | `refactor(signup): create default portfolio with sample data` |
| 3.2 | Update signup response — include portfolio info | `refactor(signup): include portfolio in response` |
| 3.3 | Remove `OnboardingService` and `OnboardingController` | `chore: remove onboarding service and controller` |
| 3.4 | Remove onboarding fields from `Tenant` entity | `refactor(entity): remove onboarding fields from Tenant` |
| 3.5 | Refactor invite tokens — include `portfolioId` and `portfolioRoleId` | `refactor(invites): scope to portfolio + role` |
| 3.6 | Update invite acceptance — handle new + existing users | `refactor(invites): handle new and existing users` |
| 3.7 | Update invite email template — include portfolio name and role | `refactor(email): portfolio-aware invite emails` |
| 3.8 | Create `POST /portfolios/{id}/members/invite` endpoint | `feat(api): add portfolio invite endpoint` |
| 3.9 | Create post-login destination endpoint — returns where to redirect | `feat(api): add login destination endpoint` |
| 3.10 | Tests: signup flow, invite both paths, post-login routing | `test: verify signup + invite + routing` |

---

## Sprint 4: Portfolio-Scoped Data Access

**Goal**: All data queries filter by portfolio_id. Biggest refactor sprint.

| # | Task | Commit Message |
|---|------|---------------|
| 4.1 | Update `LenderRepository` — portfolio-scoped query methods | `feat(repo): add portfolio-scoped lender queries` |
| 4.2 | Update `LoanRepository` — portfolio-scoped query methods | `feat(repo): add portfolio-scoped loan queries` |
| 4.3 | Update `TaskRepository` — portfolio-scoped queries | `feat(repo): add portfolio-scoped task queries` |
| 4.4 | Update `LenderService` + `LenderController` — accept portfolioId | `refactor(lenders): scope to portfolio` |
| 4.5 | Update `LoanService` + `LoanController` — accept portfolioId | `refactor(loans): scope to portfolio` |
| 4.6 | Update `TaskService` + `TaskController` — accept portfolioId | `refactor(tasks): scope to portfolio` |
| 4.7 | Update `PaymentService` + `PaymentController` — scope via loan's portfolio | `refactor(payments): scope to portfolio` |
| 4.8 | Update `DocumentService` + `DocumentController` — scope via lender/loan portfolio | `refactor(documents): scope to portfolio` |
| 4.9 | Update `ReportService` + `ReportDataService` — portfolio-scoped reports | `refactor(reports): scope to portfolio` |
| 4.10 | Tests: data isolation (lender in portfolio A not visible in B) | `test: verify portfolio data isolation` |

---

## Sprint 5: Dashboard, Calendar & Loan Movement

**Goal**: Per-portfolio and consolidated dashboards. Loan transfer between portfolios.

| # | Task | Commit Message |
|---|------|---------------|
| 5.1 | Update `DashboardService` — accept portfolioId, portfolio-scoped metrics | `refactor(dashboard): scope to portfolio` |
| 5.2 | Create consolidated dashboard — cross-portfolio rollup with comparison | `feat(dashboard): add consolidated cross-portfolio dashboard` |
| 5.3 | Create consolidated calendar — unified repayment dates across portfolios | `feat(dashboard): add consolidated repayment calendar` |
| 5.4 | Create `LoanMovementService` — validate, execute, audit | `feat(service): add LoanMovementService` |
| 5.5 | Add move endpoints: single + batch | `feat(api): add loan move endpoints` |
| 5.6 | Implement portfolio archiving in `PortfolioService` | `feat(service): add portfolio archiving` |
| 5.7 | Add archive guard — reject mutations on archived portfolios | `feat(service): enforce archived portfolio read-only` |
| 5.8 | Update `NotificationScheduler` — include portfolio name in notifications | `feat(scheduler): portfolio-aware notifications` |
| 5.9 | Tests: dashboard, loan movement, archive enforcement | `test: verify dashboard, movement, archiving` |

---

## Sprint 6: Portfolio Setup Wizard

**Goal**: Optional per-portfolio setup for branding, agreements, and custom roles.

| # | Task | Commit Message |
|---|------|---------------|
| 6.1 | Create `PortfolioSettingsService` — branding, currency, agreement config | `feat(service): add PortfolioSettingsService` |
| 6.2 | Create setup endpoints: branding, agreement template, custom roles | `feat(api): add portfolio setup wizard endpoints` |
| 6.3 | Move agreement template logic from tenant-level to portfolio-level | `refactor(agreements): scope to portfolio` |
| 6.4 | Create `PortfolioRoleService` — custom role CRUD per portfolio | `feat(service): add custom portfolio role management` |
| 6.5 | Tests: setup wizard, custom roles, agreement templates | `test: verify portfolio setup wizard` |

---

## Sprint 7: Frontend

**Goal**: Portfolio switcher, portfolio-scoped pages, remove onboarding UI.

| # | Task | Commit Message |
|---|------|---------------|
| 7.1 | Create `portfolio.store.ts` (Zustand) | `feat(frontend): add portfolio store` |
| 7.2 | Create `PortfolioSwitcher` component | `feat(frontend): add portfolio switcher` |
| 7.3 | Create `api/portfolios.api.ts` | `feat(frontend): add portfolio API client` |
| 7.4 | Restructure routes to `/portfolios/:id/*` | `refactor(frontend): portfolio-scoped routes` |
| 7.5 | Update API client — `X-Portfolio-Id` header | `refactor(frontend): add portfolio context header` |
| 7.6 | Update post-login routing — redirect based on memberships | `refactor(frontend): portfolio-aware post-login routing` |
| 7.7 | Remove onboarding pages + OwnerRoute | `chore(frontend): remove onboarding UI and OwnerRoute` |
| 7.8 | Create `SampleDataBanner` (dismissible) | `feat(frontend): add sample portfolio banner` |
| 7.9 | Create `CreatePortfolioPage` with optional wizard | `feat(frontend): add create portfolio page` |
| 7.10 | Create `PortfolioSettingsPage` (members, roles, branding) | `feat(frontend): add portfolio settings page` |
| 7.11 | Create `ConsolidatedDashboard` page | `feat(frontend): add consolidated dashboard` |
| 7.12 | Create `LoanMoveDialog` | `feat(frontend): add loan move dialog` |
| 7.13 | Update `InviteAcceptPage` — portfolio-aware | `refactor(frontend): portfolio-scoped invite flow` |
| 7.14 | Build verification | `test(frontend): verify clean build` |

---

## Sprint 8: Cleanup & Polish

**Goal**: Remove dead code, retire old systems, update docs.

| # | Task | Commit Message |
|---|------|---------------|
| 8.1 | Remove `Role.kt` enum (OWNER, STAFF, LENDER) | `chore: remove global Role enum` |
| 8.2 | Remove `StaffGroup` entity, service, controller, repository | `chore: remove StaffGroup system` |
| 8.3 | Remove `PermissionRegistry`, `ResponseShaper`, `StaffPermissionService` | `chore: remove legacy permission system` |
| 8.4 | Remove `OnboardingService`, `OnboardingController` (if not done in Sprint 3) | `chore: remove onboarding remnants` |
| 8.5 | Clean up unused imports and dead code | `chore: remove dead code` |
| 8.6 | Update CLAUDE.md with portfolio architecture conventions | `docs: update CLAUDE.md` |
| 8.7 | Write sprint notes | `docs: add portfolio architecture sprint notes` |

---

## Sprint Summary

| Sprint | Duration | Focus | Risk |
|--------|----------|-------|------|
| 1 | 4-5 days | Data model + roles | Migration file ordering |
| 2 | 4-5 days | Portfolio CRUD + sample data | Sample data realism |
| 3 | 4-5 days | Signup + invite refactor | IAM sync (workaround until v1.2.3) |
| 4 | 5-7 days | Portfolio-scoped queries (**critical path**) | Every service touched |
| 5 | 4-5 days | Dashboard + loan movement | Aggregation performance |
| 6 | 3-4 days | Setup wizard | Agreement template migration |
| 7 | 5-7 days | Frontend overhaul | Route restructuring |
| 8 | 2-3 days | Cleanup | Removing code others depend on |

**Total**: ~31-41 working days (~7-9 weeks)
**Tasks**: 87 atomic commits across 8 sprints
