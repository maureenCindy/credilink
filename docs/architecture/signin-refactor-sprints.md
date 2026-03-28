# Sign-in & Onboarding Refactor — Sprint Plan

**Date**: 2026-03-28
**Reference**: [Implementation Guide](./signin-refactor-implementation.md)
**Context**: Clean refactor — no migration constraints

---

## Sprint 1: Portfolio Roles & Data Model

**Goal**: Portfolio entity, portfolio-scoped roles, sample data flag. Replaces global OWNER/STAFF/LENDER with per-portfolio roles.

| # | Task | Commit Message |
|---|------|---------------|
| 1.1 | Create Flyway migration: `portfolios` table (with `is_sample`, branding fields) | `feat(db): create portfolios table` |
| 1.2 | Create Flyway migration: `portfolio_roles` table (system + custom roles per portfolio) | `feat(db): create portfolio_roles table` |
| 1.3 | Create Flyway migration: `portfolio_members` table (user + role per portfolio) | `feat(db): create portfolio_members table` |
| 1.4 | Create Flyway migration: add `portfolio_id` + `is_sample` to investors and loans | `feat(db): add portfolio_id and is_sample to investors and loans` |
| 1.5 | Create `Portfolio`, `PortfolioRole`, `PortfolioMember` entities + enums | `feat(entity): add Portfolio, PortfolioRole, PortfolioMember` |
| 1.6 | Create repositories for all three entities | `feat(repo): add Portfolio, PortfolioRole, PortfolioMember repositories` |
| 1.7 | Create `PortfolioRoleSeeder` — seeds default roles (Admin, Finance, Loan Officer, Auditor, Viewer) per portfolio on creation | `feat(service): add default portfolio role seeder` |
| 1.8 | Write unit tests for role seeder | `test: verify portfolio role seeder creates 5 default roles` |

---

## Sprint 2: Sample Data & Signup Refactor

**Goal**: New signup creates tenant + default portfolio with sample data. Remove onboarding.

| # | Task | Commit Message |
|---|------|---------------|
| 2.1 | Create `SampleDataService` — generates realistic lenders, loans, repayments, tasks | `feat(service): add SampleDataService for sample portfolio data` |
| 2.2 | Create `PortfolioService` — CRUD, create default portfolio, archive, delete | `feat(service): add PortfolioService` |
| 2.3 | Refactor `TenantService.signup` — create tenant + user + default portfolio + sample data + send OTP | `refactor(signup): create default portfolio with sample data on signup` |
| 2.4 | Update signup response — return portfolio info alongside user and tenant | `refactor(signup): include portfolio in signup response` |
| 2.5 | Remove `OnboardingService` and `OnboardingController` | `chore(cleanup): remove onboarding service and controller` |
| 2.6 | Remove onboarding fields from `Tenant` entity (`onboardingCompleted`, agreement fields, etc.) | `refactor(entity): remove onboarding fields from Tenant` |
| 2.7 | Create Flyway migration: drop onboarding columns from tenants | `feat(db): drop onboarding columns from tenants table` |
| 2.8 | Write unit tests for SampleDataService | `test: verify sample data creates expected lenders, loans, repayments` |
| 2.9 | Write unit tests for refactored signup | `test: verify signup creates tenant + portfolio + sample data` |

---

## Sprint 3: Portfolio-Scoped API

**Goal**: All data endpoints accept portfolio context. Portfolio CRUD endpoints.

| # | Task | Commit Message |
|---|------|---------------|
| 3.1 | Create `PortfolioController` — CRUD, list user portfolios, archive | `feat(controller): add PortfolioController` |
| 3.2 | Create `PortfolioMemberController` — invite, remove, change role | `feat(controller): add PortfolioMemberController` |
| 3.3 | Update `LenderService` + `LenderController` — portfolio-scoped queries | `refactor(lenders): scope to portfolio` |
| 3.4 | Update `LoanService` + `LoanController` — portfolio-scoped queries | `refactor(loans): scope to portfolio` |
| 3.5 | Update `DashboardService` — portfolio-scoped dashboard + consolidated view | `refactor(dashboard): add portfolio-scoped and consolidated dashboards` |
| 3.6 | Update `ReportService` — portfolio-scoped reports | `refactor(reports): scope to portfolio` |
| 3.7 | Update `TaskService` — portfolio-scoped tasks | `refactor(tasks): scope to portfolio` |
| 3.8 | Update `PlanEnforcementService` — portfolio count limits, per-portfolio limits | `refactor(plans): add portfolio-aware plan enforcement` |
| 3.9 | Write tests for portfolio data isolation | `test: verify portfolio data isolation` |

---

## Sprint 4: Portfolio Setup Wizard (Optional)

**Goal**: Per-portfolio setup wizard for branding, agreement template, and custom roles.

| # | Task | Commit Message |
|---|------|---------------|
| 4.1 | Create setup endpoints: `POST /portfolios/{id}/setup/branding` | `feat(api): add portfolio branding setup endpoint` |
| 4.2 | Create setup endpoint: `POST /portfolios/{id}/setup/agreement` (template upload) | `feat(api): add portfolio agreement template endpoint` |
| 4.3 | Create setup endpoint: `POST /portfolios/{id}/setup/roles` (custom role creation) | `feat(api): add portfolio custom role endpoint` |
| 4.4 | Move agreement template logic from `AgreementTemplateService` to portfolio scope | `refactor(agreements): scope agreement templates to portfolio` |
| 4.5 | Create `PortfolioSettingsService` — update branding, name, currency, settings | `feat(service): add PortfolioSettingsService` |
| 4.6 | Write tests for setup wizard endpoints | `test: verify portfolio setup wizard` |

---

## Sprint 5: Invite Flow Refactor

**Goal**: Invites are portfolio-scoped with role assignment. Existing users can be invited to new portfolios.

| # | Task | Commit Message |
|---|------|---------------|
| 5.1 | Refactor invite token to include `portfolioId` and `roleId` | `refactor(invites): scope invite tokens to portfolio + role` |
| 5.2 | Update invite acceptance — new user: create account + join portfolio; existing user: add membership | `refactor(invites): handle new and existing users on invite accept` |
| 5.3 | Update invite email template — include portfolio name and role | `refactor(email): update invite email with portfolio context` |
| 5.4 | Create `POST /portfolios/{id}/members/invite` endpoint | `feat(api): add portfolio invite endpoint` |
| 5.5 | Write tests for both new-user and existing-user invite paths | `test: verify portfolio invite flow` |

---

## Sprint 6: Frontend — Portfolio Switcher & New Routes

**Goal**: Portfolio switcher in sidebar. All pages portfolio-scoped. Remove onboarding UI.

| # | Task | Commit Message |
|---|------|---------------|
| 6.1 | Create `portfolio.store.ts` — list of portfolios, active selection | `feat(frontend): add portfolio Zustand store` |
| 6.2 | Create `PortfolioSwitcher` component in Sidebar | `feat(frontend): add PortfolioSwitcher dropdown` |
| 6.3 | Create portfolio API module (`api/portfolios.api.ts`) | `feat(frontend): add portfolio API client` |
| 6.4 | Update route structure to `/portfolios/:id/*` | `refactor(frontend): portfolio-scoped routes` |
| 6.5 | Update API client — add `X-Portfolio-Id` header from portfolio store | `refactor(frontend): add portfolio context to API client` |
| 6.6 | Update post-login routing — redirect to portfolio based on memberships | `refactor(frontend): portfolio-aware post-login routing` |
| 6.7 | Remove OnboardingPage and all step components | `chore(frontend): remove onboarding UI` |
| 6.8 | Remove `OwnerRoute` — replace with portfolio role check | `refactor(frontend): replace OwnerRoute with portfolio role guard` |
| 6.9 | Remove `onboardingCompleted` logic from ProtectedRoute | `refactor(frontend): remove onboarding redirect from ProtectedRoute` |
| 6.10 | Create `SampleDataBanner` component (dismissible) | `feat(frontend): add sample portfolio banner` |
| 6.11 | Create `CreatePortfolioPage` with optional setup wizard | `feat(frontend): add create portfolio page with setup wizard` |
| 6.12 | Create `PortfolioSettingsPage` (members, roles, branding) | `feat(frontend): add portfolio settings page` |
| 6.13 | Update InviteAcceptPage — portfolio-aware invite flow | `refactor(frontend): update invite page for portfolio context` |
| 6.14 | Create "All Portfolios" consolidated dashboard page | `feat(frontend): add consolidated portfolios dashboard` |
| 6.15 | Frontend build verification | `test(frontend): verify clean build after refactor` |

---

## Sprint 7: Cleanup & Polish

**Goal**: Remove dead code, update docs, final verification.

| # | Task | Commit Message |
|---|------|---------------|
| 7.1 | Remove `Role.kt` enum (OWNER, STAFF, LENDER) — roles now in portfolio_roles table | `chore(cleanup): remove global Role enum` |
| 7.2 | Remove `StaffGroup` entity and related services (replaced by portfolio roles) | `chore(cleanup): remove StaffGroup system` |
| 7.3 | Remove `PermissionRegistry` and `ResponseShaper` (replaced by IAM + portfolio roles) | `chore(cleanup): remove legacy permission system` |
| 7.4 | Clean up unused imports and dead code across all files | `chore(cleanup): remove dead code and unused imports` |
| 7.5 | Update CLAUDE.md with new architecture conventions | `docs: update CLAUDE.md for portfolio architecture` |
| 7.6 | Write sprint notes | `docs: add signin refactor sprint notes` |

---

## Sprint Summary

| Sprint | Duration | Focus |
|--------|----------|-------|
| 1 | 4-5 days | Data model + portfolio roles |
| 2 | 4-5 days | Sample data + signup refactor |
| 3 | 5-7 days | Portfolio-scoped API (biggest sprint) |
| 4 | 3-4 days | Optional setup wizard |
| 5 | 3-4 days | Invite flow refactor |
| 6 | 5-7 days | Frontend overhaul |
| 7 | 2-3 days | Cleanup |

**Total**: ~26-35 working days (~6-8 weeks)

---

## Overlap with Existing Work

This refactor **merges with** the Loan Portfolios feature spec — they share the same data model (portfolios table, portfolio members, portfolio-scoped data). The difference:

- **Loan Portfolios spec** focused on the data model and API scoping
- **This spec** focuses on the user journey (signup → sample data → portfolio switcher)

Sprint 1-3 of this plan **replace** Sprint 1-3 of the Loan Portfolios sprint plan. Sprints 4-6 are new (setup wizard, invite refactor, frontend). Sprint 7 is cleanup.

The two can be implemented as a single feature branch: `feat/portfolio-architecture`.
