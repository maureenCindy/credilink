# CrediLink Phase 1: Core Platform (MVP) — Implementation Checklist

> **Status:** In Progress | **Started:** March 2026
> **Architecture:** Multi-Tenant SaaS (shared DB + tenant_id discriminator)

---

## Week 1-2: Foundation

### Backend Scaffolding
- [x] Initialize Spring Boot 3.x project with Kotlin + Gradle Kotlin DSL
- [x] Configure `build.gradle.kts` with all dependencies
- [x] Create `application.yml` with dev/staging/prod profiles
- [x] Create `CrediLinkApplication.kt` entry point
- [x] Set up Docker Compose (PostgreSQL + backend + frontend)
- [x] Create `.env.example` with required variables
- [x] Create `docker/Dockerfile` for backend

### Multi-Tenancy Infrastructure
- [x] Create `TenantContext.kt` (ThreadLocal holder for current tenant ID)
- [x] Create `TenantFilter.kt` (servlet filter: JWT → TenantContext, clear on complete)
- [x] Create `TenantInterceptor.kt` (Hibernate interceptor for auto-setting tenant_id)
- [x] Create `PlanEnforcementService.kt` (check usage vs plan limits before create ops)
- [x] Create `PlanLimitExceededException.kt`

### Database & Entities — Global
- [x] Create `BaseEntity.kt` (UUID PK, createdAt, updatedAt, JPA auditing)
- [x] Create `TenantAwareBaseEntity.kt` (extends BaseEntity + tenant_id column)
- [x] Enable JPA Auditing (`JpaAuditConfig.kt` + `AuditorAware` impl)
- [x] Create `Tenant.kt` entity (name, slug, subscriptionTier, status, ownerUserId)
- [x] Create `SubscriptionPlan.kt` entity (tier, maxInvestors, maxLoans, maxUsers, features JSONB)
- [x] Create `SubscriptionTier.kt` enum (STARTER, PROFESSIONAL, ENTERPRISE)
- [x] Create `TenantStatus.kt` enum (ACTIVE, SUSPENDED, CANCELLED)

### Database & Entities — Tenant-Scoped
- [x] Create `User.kt` entity (extends TenantAwareBaseEntity) + `Role.kt` enum (OWNER, ADMIN, LOAN_OFFICER, FINANCE, INVESTOR)
- [x] Create `Investor.kt` entity + `InvestorCodeGenerator.kt`
- [x] Create `NextOfKin.kt` entity
- [x] Create `KycDocument.kt` entity + `DocumentType.kt` enum
- [x] Create `Loan.kt` entity + enums (`LoanStatus`, `InterestModel`)
- [x] Create `RepaymentSchedule.kt` entity + `RepaymentStatus.kt` enum
- [x] Create `Payment.kt` entity + enums (`PaymentStatus`, `PaymentMethod`)
- [x] Create `Notification.kt` entity + enums (`NotificationType`, `NotificationChannel`, `DeliveryStatus`)
- [x] Create `AuditLog.kt` entity + `AuditAction.kt` enum
- [x] Create `Task.kt` entity + enums (`TaskPriority`, `TaskStatus`)
- [x] Create `ExchangeRate.kt` entity
- [x] Create `LoanDocument.kt` entity
- [x] Create `EncryptionConverter.kt` (AES-256 for sensitive fields)
- [x] Create `PreferredChannel.kt` enum

### Flyway Migrations
- [x] V1: `create_tenants_and_plans_tables.sql`
- [x] V2: `create_users_table.sql` (with tenant_id + composite indexes)
- [x] V3: `create_investors_table.sql` (with tenant_id + next_of_kin + kyc_documents)
- [x] V4: `create_loans_table.sql` (with tenant_id)
- [x] V5: `create_repayment_schedules_table.sql` (with tenant_id)
- [x] V6: `create_payments_table.sql` (with tenant_id)
- [x] V7: `create_notifications_table.sql` (with tenant_id)
- [x] V8: `create_audit_logs_table.sql` (with tenant_id)
- [x] V9: `create_tasks_table.sql` (with tenant_id)
- [x] V10: `create_exchange_rates_table.sql` (with tenant_id)
- [x] V11: `create_loan_documents_table.sql` (with tenant_id)
- [x] V12: `seed_subscription_plans.sql` (Starter, Professional, Enterprise)

### Frontend Scaffolding
- [x] Initialize Vite + React 18 + TypeScript project with pnpm
- [x] Install and configure Tailwind CSS
- [x] Initialize shadcn/ui with `components.json`
- [x] Set up path aliases (`@/`) in `tsconfig.json` and `vite.config.ts`
- [x] Create `src/lib/utils.ts` with `cn()` helper
- [x] Create `src/styles/globals.css` with Tailwind directives + CSS variables
- [x] Create base TypeScript types (`api.types.ts`, `auth.types.ts`, `tenant.types.ts`)

---

## Week 3-4: Authentication, Signup & User Management

### Backend — Auth & Security
- [x] Create `SecurityConfig.kt` (filter chain, CORS, public endpoints for /auth/**, /tenants/signup)
- [x] Create `CorsConfig.kt`
- [x] Create `JwtTokenProvider.kt` (generate/validate/parse with userId, tenantId, role claims)
- [x] Create `JwtAuthFilter.kt` (extract Bearer token, set SecurityContext + TenantContext)
- [x] Create `CustomUserDetails.kt` (with tenantId field)
- [x] Create `CustomUserDetailsService.kt`
- [x] Create `GlobalExceptionHandler.kt` (@RestControllerAdvice)
- [x] Create custom exceptions: `ResourceNotFoundException`, `UnauthorizedException`, `BadRequestException`, `DuplicateResourceException`

### Backend — Tenant Signup
- [x] Create `TenantRepository.kt`
- [x] Create `SubscriptionPlanRepository.kt`
- [x] Create `TenantService.kt` (signup: create tenant + OWNER user, get tenant, update settings)
- [x] Create `TenantController.kt` (POST /signup, GET /me, PUT /me, GET /me/usage)
- [x] Create `SignupRequest.kt` DTO (orgName, adminEmail, adminPassword, planTier)
- [x] Create `TenantResponse.kt`, `PlanUsageResponse.kt` DTOs
- [x] Create `TenantMapper.kt`
- [x] Create `SlugGenerator.kt` util (org name → URL-safe slug)

### Backend — Auth Endpoints
- [x] Create `AuthController.kt` (login, refresh, logout, forgot-password, reset-password)
- [x] Create `AuthService.kt` (BCrypt password encoding, JWT generation, refresh token rotation)
- [x] Create `LoginRequest.kt`, `AuthResponse.kt` DTOs
- [x] Create `ApiResponse.kt` response envelope

### Backend — User Management
- [x] Create `UserRepository.kt` (tenant-scoped queries)
- [x] Create `UserService.kt` (CRUD + invite flow: generate invite token, accept invite)
- [x] Create `UserController.kt` (CRUD, /invite, /accept-invite, /me)
- [x] Create `InviteUserRequest.kt`, `AcceptInviteRequest.kt`, `UserResponse.kt` DTOs
- [x] Create `UserMapper.kt`
- [x] Plan limit check: user count vs maxUsers on invite

### Frontend — Auth & Signup
- [x] Create `stores/auth.store.ts` (Zustand — tokens, user, role, tenantId, actions)
- [x] Create `stores/tenant.store.ts` (Zustand — tenant info, plan tier, usage)
- [x] Create `stores/ui.store.ts` (Zustand — sidebar, theme)
- [x] Create `api/client.ts` (Axios instance + JWT interceptor + auto-refresh)
- [x] Create `api/auth.api.ts` (login, signup, refresh, forgot/reset password)
- [x] Create `api/tenant.api.ts` (get tenant, update, usage)
- [x] Create `api/users.api.ts` (CRUD, invite, accept)
- [x] Create `schemas/auth.schema.ts` (Zod — login, signup, password reset)
- [x] Create `schemas/tenant.schema.ts` (Zod — org settings)
- [x] Create `types/tenant.types.ts` (Tenant, SubscriptionPlan, PlanUsage)
- [x] Create `SignupPage.tsx` (org name, admin email, password, plan selection)
- [x] Create `LoginPage.tsx` (email + password)
- [x] Create `ForgotPasswordPage.tsx`
- [x] Create `ResetPasswordPage.tsx`
- [x] Create `InviteAcceptPage.tsx` (accept invite + set password)

### Frontend — Layout & Routing
- [x] Create `routes/index.tsx` with `createBrowserRouter`
- [x] Create `routes/ProtectedRoute.tsx` (auth + role + tenant guard)
- [x] Create `routes/role-routes.ts` (route definitions per role)
- [x] Create `components/layout/AppLayout.tsx` (sidebar + header + Outlet)
- [x] Create `components/layout/Sidebar.tsx` (role-aware nav + tenant name display)
- [x] Create `components/layout/Header.tsx` (user menu, notifications bell placeholder)
- [x] Create `components/layout/MobileNav.tsx` (responsive drawer)
- [x] Create `pages/settings/ProfileSettingsPage.tsx`
- [ ] Install shadcn components: button, input, form, card, dropdown-menu, dialog, sonner, separator, avatar, sheet (using Tailwind equivalents inline for now)

---

## Week 5-6: Investor Onboarding & Loan Management

### Backend — Investors
- [x] Create `InvestorRepository.kt` (tenant-scoped queries, search, filter)
- [x] Create `InvestorService.kt` (CRUD + onboarding with next-of-kin + plan limit check)
- [x] Create `InvestorController.kt` (all investor endpoints)
- [x] Create `NextOfKinRepository.kt`
- [x] Create `KycDocumentRepository.kt`
- [x] Create `FileStorageService.kt` (local/S3 file uploads, tenant-scoped paths)
- [x] Create `CreateInvestorRequest.kt`, `UpdateNextOfKinRequest.kt` DTOs
- [x] Create `InvestorResponse.kt` DTO
- [x] Create `InvestorMapper.kt`
- [x] Create `InvestorCodeGenerator.kt` util

### Backend — Loans
- [x] Create `LoanRepository.kt` (tenant-scoped, Specifications for filtering)
- [x] Create `LoanService.kt` (CRUD + status transitions + plan limit check)
- [x] Create `LoanController.kt` (all loan endpoints)
- [x] Create `InterestCalculator.kt` (3 models: compounded bullet, non-compound monthly, non-compound bullet)
- [x] Create `RepaymentService.kt` (auto-generate schedule on loan activation)
- [x] Create `RepaymentScheduleRepository.kt` (tenant-scoped)
- [x] Create `LoanCodeGenerator.kt` util
- [x] Create `CreateLoanRequest.kt`, `LoanResponse.kt`, `LoanDetailResponse.kt`, `RepaymentResponse.kt` DTOs
- [x] Create `LoanMapper.kt`, `RepaymentMapper.kt`

### Frontend — Shared Components
- [x] Create `components/common/DataTable.tsx` (generic table with pagination/sort/filter)
- [x] Create `components/common/StatusBadge.tsx` (loan/payment status badges)
- [x] Create `components/common/CurrencyDisplay.tsx` (formatted currency with symbol)
- [x] Create `components/common/FileUpload.tsx` (KYC / proof-of-payment uploader)
- [x] Create `components/common/ConfirmDialog.tsx`
- [x] Create `components/common/PlanLimitBanner.tsx` ("Upgrade to add more" banner)
- [x] Create `components/common/EmptyState.tsx`
- [x] Create `components/common/LoadingSpinner.tsx`
- [x] Create `components/common/PageHeader.tsx`
- [x] Create `lib/query-keys.ts` (TanStack Query key factory)
- [x] Create `lib/constants.ts` (role permissions map, plan limits)
- [x] Create `lib/currency.ts` (currency formatting)
- [x] Create `lib/date.ts` (date-fns wrappers)
- [ ] Install shadcn: table, badge, tabs, select, skeleton, progress, tooltip (using Tailwind equivalents inline for now)

### Frontend — Investors
- [x] Create `types/investor.types.ts`
- [x] Create `schemas/investor.schema.ts` (Zod validation)
- [x] Create `api/investors.api.ts`
- [x] Create `hooks/useInvestors.ts` (TanStack Query)
- [x] Create `hooks/useTenant.ts` (plan usage checks: canCreateInvestor, canCreateLoan, etc.)
- [x] Create `pages/investors/InvestorListPage.tsx` with DataTable
- [x] Create `pages/investors/InvestorOnboardingPage.tsx` (multi-step form)
- [x] Create `components/investors/InvestorForm.tsx` (profile fields)
- [x] Create `components/investors/NextOfKinForm.tsx`
- [x] Create `components/investors/KycDocumentList.tsx`
- [x] Create `pages/investors/InvestorDetailPage.tsx`
- [x] Create `components/investors/InvestorProfileCard.tsx`

### Frontend — Loans
- [x] Create `types/loan.types.ts`
- [x] Create `schemas/loan.schema.ts` (Zod validation)
- [x] Create `api/loans.api.ts`
- [x] Create `hooks/useLoans.ts` (TanStack Query)
- [x] Create `pages/loans/LoanListPage.tsx` with DataTable
- [x] Create `pages/loans/CreateLoanPage.tsx`
- [x] Create `components/loans/LoanForm.tsx` (interest model selector, dynamic fields)
- [x] Create `components/loans/InterestModelSelector.tsx` (integrated into LoanForm)
- [x] Create `pages/loans/LoanDetailPage.tsx`
- [x] Create `components/loans/LoanDetailCard.tsx`
- [x] Create `components/loans/RepaymentScheduleTable.tsx`
- [x] Create `components/loans/LoanStatusTimeline.tsx`

---

## Week 7-8: Dashboards, Audit Trail & Polish

### Backend — Dashboards & Audit
- [x] Create `DashboardService.kt` (role-specific aggregations, tenant-scoped)
- [x] Create `DashboardController.kt` (`/api/v1/dashboard/**`)
- [x] Create `DashboardResponse.kt` DTOs (AdminDashboard, LoanOfficerDashboard)
- [x] Create `AuditService.kt` (immutable append-only writes, tenant-scoped)
- [x] Create `AuditLogRepository.kt` (tenant-scoped, filtered queries)
- [x] Create `AuditLogController.kt` (Admin/Owner only, paginated + filterable)
- [x] Integrate audit logging into all existing services (create, update, delete, login/logout)
- [x] Integrate `TenantContext` tenant_id into all audit log entries

### Frontend — Dashboards
- [x] Create `types/dashboard.types.ts`
- [x] Create `api/dashboard.api.ts`
- [x] Create `hooks/useDashboard.ts`
- [x] Create `pages/dashboard/AdminDashboardPage.tsx`
- [x] Create `pages/dashboard/LoanOfficerDashboardPage.tsx`
- [x] Create `components/dashboard/PortfolioSummaryCard.tsx`
- [x] Create `components/dashboard/OverdueLoansWidget.tsx`
- [x] Create `components/dashboard/UpcomingRepaymentsWidget.tsx`
- [x] Create `components/dashboard/RecentActivityFeed.tsx`
- [x] Install + configure Recharts for dashboard charts
- [x] Create `components/dashboard/CollectionRateChart.tsx`

### Frontend — Tenant Settings & Subscription
- [x] Create `pages/settings/TenantSettingsPage.tsx` (org name, settings — Owner/Admin)
- [x] Create `pages/settings/SubscriptionPage.tsx` (plan usage bars, current tier — Owner)

### Frontend — Audit Log Viewer
- [x] Create `pages/audit/AuditLogPage.tsx` (Admin/Owner only)
- [x] Filterable table: by entity type, action, user, date range

### Testing
- [ ] Backend: `TenantIsolationTest.kt` (verify Tenant A can't see Tenant B data)
- [x] Backend: `PlanEnforcementTest.kt` (verify limits enforced for Starter/Pro/Enterprise)
- [x] Backend: `InterestCalculatorTest.kt` (all 3 models with known values)
- [x] Backend: `AuthServiceTest.kt` (login, refresh, tenant-scoped auth)
- [x] Backend: `TenantServiceTest.kt` (signup, plan checks)
- [x] Backend: `LoanServiceTest.kt` (CRUD, interest calculations, status transitions)
- [x] Backend: `AuthControllerTest.kt` (@WebMvcTest)
- [x] Backend: `TenantControllerTest.kt` (@WebMvcTest)
- [ ] Backend: `LoanRepositoryTest.kt` (@DataJpaTest + Testcontainers)
- [x] Frontend: Vitest config + setup
- [x] Frontend: Auth store tests
- [x] Frontend: Login/Signup component tests
- [ ] Responsive testing across breakpoints (mobile, tablet, desktop)

### Polish
- [x] Create `pages/errors/NotFoundPage.tsx`
- [x] Create `pages/errors/UnauthorizedPage.tsx`
- [ ] Loading states and skeleton screens on all data pages
- [x] Toast notifications for success/error actions (Sonner)
- [ ] Mobile responsiveness verification
- [ ] Swagger UI verification at `/swagger-ui.html`
- [x] OpenAPI config (`OpenApiConfig.kt`)

---

## Summary Stats

| Category | Total Items |
|----------|------------|
| Backend Scaffolding & Config | ~12 |
| Multi-Tenancy Infrastructure | ~5 |
| Database Entities & Enums | ~20 |
| Flyway Migrations | 12 |
| Backend Services & Controllers | ~25 |
| Backend DTOs & Mappers | ~20 |
| Frontend Scaffolding | ~7 |
| Frontend Pages | ~20 |
| Frontend Components | ~30 |
| Frontend Stores/Hooks/Schemas | ~18 |
| Tests | ~14 |
| **Total** | **~183** |
