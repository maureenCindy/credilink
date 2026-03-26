# RepayIntel Implementation Plan

> **Version:** 2.0 | **Date:** March 2026 | **Status:** Draft
>
> Investment & Loan Management Platform — Multi-Tenant SaaS
> React + Spring Boot (Kotlin)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Multi-Tenant SaaS Architecture](#2-multi-tenant-saas-architecture)
3. [Folder Structure](#3-folder-structure)
4. [Backend Implementation Plan](#4-backend-implementation-plan)
5. [Frontend Implementation Plan](#5-frontend-implementation-plan)
6. [Shared Conventions & Skills Applied](#6-shared-conventions--skills-applied)
7. [Phase 1: Core Platform (MVP)](#7-phase-1-core-platform-mvp)
8. [Phase 2: Automation and Finance](#8-phase-2-automation-and-finance)
9. [Phase 3: Investor Portal & Advanced Features](#9-phase-3-investor-portal--advanced-features)
10. [DevOps & Deployment](#10-devops--deployment)
11. [Testing Strategy](#11-testing-strategy)
12. [Security Checklist](#12-security-checklist)
13. [Skills Reference Matrix](#13-skills-reference-matrix)

---

## 1. Project Overview

RepayIntel is a **multi-tenant SaaS platform** that digitizes the full lifecycle of investor-funded loans. It replaces spreadsheet-based tracking with a centralized system covering loan agreements, disbursement documentation, repayment scheduling, task management, and payment reconciliation.

Each organization (tenant) gets its own isolated data space within a shared infrastructure, with subscription tiers controlling feature access and usage limits.

**Tech Stack:**

| Layer | Technology |
|-------|-----------|
| Backend | Kotlin 1.9+ / Spring Boot 3.x |
| Frontend | React 18+ / TypeScript / Vite |
| UI | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL 16+ (shared DB, tenant_id discriminator) |
| ORM | Spring Data JPA + Hibernate (multi-tenancy: DISCRIMINATOR) |
| Auth | Spring Security + JWT (tenant-aware) |
| Build (BE) | Gradle (Kotlin DSL) |
| Build (FE) | Vite + pnpm |
| Containerization | Docker + Docker Compose |
| CI/CD | GitHub Actions |

---

## 2. Multi-Tenant SaaS Architecture

### 2.1 Tenancy Model

RepayIntel uses a **shared database with `tenant_id` discriminator** strategy (Hibernate `MultiTenancyStrategy.DISCRIMINATOR`). All tenant data lives in the same PostgreSQL database and tables, isolated by a `tenant_id` UUID column on every tenant-scoped entity.

```
┌─────────────────────────────────────────────────────┐
│                   PostgreSQL DB                      │
│                                                      │
│  ┌──────────────────────────────────────────────┐   │
│  │  users        (tenant_id = AAA)              │   │
│  │  investors    (tenant_id = AAA)              │   │
│  │  loans        (tenant_id = AAA)              │   │
│  │  ...                                          │   │
│  ├──────────────────────────────────────────────┤   │
│  │  users        (tenant_id = BBB)              │   │
│  │  investors    (tenant_id = BBB)              │   │
│  │  loans        (tenant_id = BBB)              │   │
│  │  ...                                          │   │
│  ├──────────────────────────────────────────────┤   │
│  │  tenants      (global — no tenant_id)        │   │
│  │  subscription_plans (global)                  │   │
│  └──────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

**Why this approach:**
- Simple to operate — single DB, single migration path, single backup
- Scales to hundreds of tenants without connection pool overhead
- Can upgrade to schema-per-tenant later (Hibernate supports both) if a client requires physical isolation
- Row-level filtering via `@Filter` or repository-level `WHERE tenant_id = ?` on every query

### 2.2 Tenant Lifecycle

```
1. Org signs up → Tenant record created (slug, plan = STARTER)
2. First user becomes OWNER (super-admin of that tenant)
3. OWNER invites staff → Users created with tenant_id
4. All data created within that tenant is scoped by tenant_id
5. OWNER can upgrade plan via subscription management
```

### 2.3 Subscription Tiers

| Feature | Starter (Free/Low) | Professional | Enterprise |
|---------|-------------------|-------------|-----------|
| **Investors** | Up to 5 | Up to 25 | Unlimited |
| **Active Loans** | Up to 10 | Unlimited | Unlimited |
| **Staff Users** | 1 (Admin only) | Up to 5 | Unlimited |
| **Notifications** | Email only | Email + SMS | Email + SMS + priority |
| **Reports & Exports** | Basic (CSV) | PDF + Excel | PDF + Excel + API |
| **Multi-Currency** | Single currency | Up to 3 currencies | Unlimited |
| **2FA** | Not available | Admin only | All roles |
| **Audit Log Retention** | 90 days | 1 year | Unlimited |
| **API Access** | Not available | Not available | Full REST API |
| **Support** | Community | Email | Priority + onboarding |

### 2.4 Tenant-Aware Architecture

**Request Flow:**
```
Client Request
  → JWT contains: { userId, tenantId, role }
  → JwtAuthFilter extracts tenantId → sets TenantContext (ThreadLocal)
  → Spring Security sets Authentication with tenant + role
  → Repository queries auto-append: WHERE tenant_id = :currentTenantId
  → Response scoped to tenant data only
```

**Key components:**
- `TenantContext` — ThreadLocal holder for current tenant ID
- `TenantFilter` — Servlet filter that extracts tenant from JWT and sets context
- `TenantAwareBaseEntity` — extends `BaseEntity` with `tenant_id` column
- `TenantAwareRepository` — base repository interface that adds tenant filtering
- `PlanEnforcementService` — checks usage limits before create operations

### 2.5 Global vs. Tenant-Scoped Entities

| Entity | Scope | Reason |
|--------|-------|--------|
| `tenants` | Global | Tenant registry |
| `subscription_plans` | Global | Plan definitions |
| `users` | Tenant-scoped | Staff/investors belong to a tenant |
| `investors` | Tenant-scoped | Investor data per org |
| `loans` | Tenant-scoped | Loan agreements per org |
| `repayment_schedules` | Tenant-scoped | Per-loan repayments |
| `payments` | Tenant-scoped | Per-loan payments |
| `notifications` | Tenant-scoped | Per-user notifications |
| `audit_logs` | Tenant-scoped | Per-tenant audit trail |
| `tasks` | Tenant-scoped | Per-tenant task assignments |
| `exchange_rates` | Tenant-scoped | Orgs may have different rates |
| `kyc_documents` | Tenant-scoped | Per-investor docs |
| `loan_documents` | Tenant-scoped | Per-loan docs |
| `next_of_kin` | Tenant-scoped | Per-investor |

---

## 3. Folder Structure

```
credilink/
├── docs/                                    # Project documentation
│   ├── CrediLink_Stakeholder_PRD.docx
│   ├── CrediLink_Technical_Architecture.docx
│   ├── Credilink_Implementation_Plan.md     # This document
│   ├── Phase1_Implementation_Checklist.md   # Phase 1 tracking
│   └── adr/                                 # Architecture Decision Records
│       ├── 001-monorepo-structure.md
│       └── 002-multi-tenant-shared-db.md
│
├── backend/                                 # Spring Boot (Kotlin) application
│   ├── build.gradle.kts                     # Gradle Kotlin DSL build config
│   ├── settings.gradle.kts
│   ├── gradle/
│   │   └── wrapper/
│   ├── docker/
│   │   └── Dockerfile                       # Backend Docker image
│   └── src/
│       ├── main/
│       │   ├── kotlin/com/credilink/
│       │   │   ├── CrediLinkApplication.kt  # @SpringBootApplication entry point
│       │   │   │
│       │   │   ├── config/                  # Spring configuration
│       │   │   │   ├── SecurityConfig.kt    # Spring Security + JWT filter chain
│       │   │   │   ├── CorsConfig.kt        # CORS policy
│       │   │   │   ├── JpaAuditConfig.kt    # @EnableJpaAuditing + AuditorAware
│       │   │   │   ├── AsyncConfig.kt       # @Async thread pool for notifications
│       │   │   │   └── OpenApiConfig.kt     # SpringDoc/Swagger config
│       │   │   │
│       │   │   ├── tenant/                  # Multi-tenancy infrastructure
│       │   │   │   ├── TenantContext.kt     # ThreadLocal holder for current tenant ID
│       │   │   │   ├── TenantFilter.kt      # Servlet filter: JWT → TenantContext
│       │   │   │   ├── TenantAwareBaseEntity.kt  # BaseEntity + tenant_id column
│       │   │   │   ├── TenantInterceptor.kt # Hibernate interceptor for auto-setting tenant_id
│       │   │   │   └── PlanEnforcementService.kt # Checks subscription limits
│       │   │   │
│       │   │   ├── security/                # JWT & auth components
│       │   │   │   ├── JwtTokenProvider.kt  # Token with userId + tenantId + role claims
│       │   │   │   ├── JwtAuthFilter.kt     # OncePerRequestFilter for Bearer tokens
│       │   │   │   ├── CustomUserDetails.kt # UserDetails with tenantId
│       │   │   │   ├── CustomUserDetailsService.kt
│       │   │   │   └── EncryptionConverter.kt # AES-256 @Convert for sensitive fields
│       │   │   │
│       │   │   ├── entity/                  # JPA entities
│       │   │   │   ├── BaseEntity.kt        # id, createdAt, updatedAt (mapped superclass)
│       │   │   │   ├── Tenant.kt            # Global: org name, slug, plan, status
│       │   │   │   ├── SubscriptionPlan.kt  # Global: plan name, limits, price
│       │   │   │   ├── User.kt              # Tenant-scoped (extends TenantAwareBaseEntity)
│       │   │   │   ├── Investor.kt
│       │   │   │   ├── NextOfKin.kt
│       │   │   │   ├── KycDocument.kt
│       │   │   │   ├── Loan.kt
│       │   │   │   ├── RepaymentSchedule.kt
│       │   │   │   ├── Payment.kt
│       │   │   │   ├── Notification.kt
│       │   │   │   ├── AuditLog.kt
│       │   │   │   ├── Task.kt
│       │   │   │   ├── ExchangeRate.kt
│       │   │   │   └── LoanDocument.kt
│       │   │   │
│       │   │   ├── enums/                   # Enumerations
│       │   │   │   ├── Role.kt              # OWNER, ADMIN, LOAN_OFFICER, FINANCE, INVESTOR
│       │   │   │   ├── LoanStatus.kt        # DRAFT, ACTIVE, MATURED, DEFAULTED, CLOSED, RESTRUCTURED
│       │   │   │   ├── InterestModel.kt     # COMPOUNDED_BULLET, NON_COMPOUND_MONTHLY, NON_COMPOUND_BULLET
│       │   │   │   ├── RepaymentStatus.kt   # PENDING, PAID, PARTIAL, OVERDUE, WAIVED
│       │   │   │   ├── PaymentStatus.kt     # PENDING_APPROVAL, APPROVED, REJECTED
│       │   │   │   ├── PaymentMethod.kt     # BANK_TRANSFER, CASH, MOBILE_MONEY, OTHER
│       │   │   │   ├── SubscriptionTier.kt  # STARTER, PROFESSIONAL, ENTERPRISE
│       │   │   │   ├── TenantStatus.kt      # ACTIVE, SUSPENDED, CANCELLED
│       │   │   │   ├── NotificationType.kt
│       │   │   │   ├── NotificationChannel.kt
│       │   │   │   ├── DeliveryStatus.kt
│       │   │   │   ├── TaskPriority.kt
│       │   │   │   ├── TaskStatus.kt
│       │   │   │   ├── DocumentType.kt
│       │   │   │   ├── AuditAction.kt
│       │   │   │   └── PreferredChannel.kt
│       │   │   │
│       │   │   ├── dto/                     # Data Transfer Objects
│       │   │   │   ├── request/             # Incoming request bodies
│       │   │   │   │   ├── SignupRequest.kt # Org signup: org name, admin email, password, plan
│       │   │   │   │   ├── LoginRequest.kt
│       │   │   │   │   ├── CreateUserRequest.kt
│       │   │   │   │   ├── InviteUserRequest.kt # Invite staff to tenant
│       │   │   │   │   ├── CreateInvestorRequest.kt
│       │   │   │   │   ├── CreateLoanRequest.kt
│       │   │   │   │   ├── RecordPaymentRequest.kt
│       │   │   │   │   ├── CreateTaskRequest.kt
│       │   │   │   │   └── UpdateNextOfKinRequest.kt
│       │   │   │   └── response/            # Outgoing response bodies
│       │   │   │       ├── ApiResponse.kt   # { data, message, status, errors, pagination }
│       │   │   │       ├── AuthResponse.kt  # { accessToken, refreshToken, expiresIn, tenant }
│       │   │   │       ├── TenantResponse.kt
│       │   │   │       ├── UserResponse.kt
│       │   │   │       ├── InvestorResponse.kt
│       │   │   │       ├── LoanResponse.kt
│       │   │   │       ├── LoanDetailResponse.kt
│       │   │   │       ├── RepaymentResponse.kt
│       │   │   │       ├── PaymentResponse.kt
│       │   │   │       ├── DashboardResponse.kt
│       │   │   │       ├── NotificationResponse.kt
│       │   │   │       ├── TaskResponse.kt
│       │   │   │       └── PlanUsageResponse.kt # Current usage vs plan limits
│       │   │   │
│       │   │   ├── mapper/                  # Entity <-> DTO mappers
│       │   │   │   ├── TenantMapper.kt
│       │   │   │   ├── UserMapper.kt
│       │   │   │   ├── InvestorMapper.kt
│       │   │   │   ├── LoanMapper.kt
│       │   │   │   ├── RepaymentMapper.kt
│       │   │   │   ├── PaymentMapper.kt
│       │   │   │   └── TaskMapper.kt
│       │   │   │
│       │   │   ├── repository/              # Spring Data JPA repositories
│       │   │   │   ├── TenantRepository.kt  # Global (no tenant filter)
│       │   │   │   ├── SubscriptionPlanRepository.kt # Global
│       │   │   │   ├── UserRepository.kt    # Tenant-scoped queries
│       │   │   │   ├── InvestorRepository.kt
│       │   │   │   ├── NextOfKinRepository.kt
│       │   │   │   ├── KycDocumentRepository.kt
│       │   │   │   ├── LoanRepository.kt
│       │   │   │   ├── RepaymentScheduleRepository.kt
│       │   │   │   ├── PaymentRepository.kt
│       │   │   │   ├── NotificationRepository.kt
│       │   │   │   ├── AuditLogRepository.kt
│       │   │   │   ├── TaskRepository.kt
│       │   │   │   ├── ExchangeRateRepository.kt
│       │   │   │   └── LoanDocumentRepository.kt
│       │   │   │
│       │   │   ├── service/                 # Business logic
│       │   │   │   ├── TenantService.kt     # Org signup, tenant management, plan checks
│       │   │   │   ├── AuthService.kt       # Login, refresh, logout, password reset
│       │   │   │   ├── UserService.kt       # User CRUD + invite flow
│       │   │   │   ├── InvestorService.kt
│       │   │   │   ├── LoanService.kt       # Loan CRUD + interest calculations
│       │   │   │   ├── RepaymentService.kt  # Schedule generation + tracking
│       │   │   │   ├── PaymentService.kt    # Payment recording + approval
│       │   │   │   ├── NotificationService.kt
│       │   │   │   ├── AuditService.kt      # Immutable audit log writes
│       │   │   │   ├── TaskService.kt
│       │   │   │   ├── DashboardService.kt  # Role-specific dashboard aggregation
│       │   │   │   ├── ReportService.kt     # Report generation (PDF/Excel)
│       │   │   │   ├── FileStorageService.kt # KYC docs, proof-of-payment uploads
│       │   │   │   └── ExchangeRateService.kt
│       │   │   │
│       │   │   ├── controller/              # REST API endpoints
│       │   │   │   ├── TenantController.kt  # /api/v1/tenants/** (signup, settings)
│       │   │   │   ├── AuthController.kt    # /api/v1/auth/**
│       │   │   │   ├── UserController.kt    # /api/v1/users/**
│       │   │   │   ├── InvestorController.kt # /api/v1/investors/**
│       │   │   │   ├── LoanController.kt    # /api/v1/loans/**
│       │   │   │   ├── PaymentController.kt # /api/v1/payments/**
│       │   │   │   ├── NotificationController.kt # /api/v1/notifications/**
│       │   │   │   ├── TaskController.kt    # /api/v1/tasks/**
│       │   │   │   ├── DashboardController.kt # /api/v1/dashboard/**
│       │   │   │   ├── ReportController.kt  # /api/v1/reports/**
│       │   │   │   └── AuditLogController.kt # /api/v1/audit-logs/**
│       │   │   │
│       │   │   ├── exception/               # Error handling
│       │   │   │   ├── GlobalExceptionHandler.kt  # @RestControllerAdvice
│       │   │   │   ├── ResourceNotFoundException.kt
│       │   │   │   ├── UnauthorizedException.kt
│       │   │   │   ├── BadRequestException.kt
│       │   │   │   ├── DuplicateResourceException.kt
│       │   │   │   └── PlanLimitExceededException.kt # Subscription limit hit
│       │   │   │
│       │   │   ├── scheduler/               # Scheduled tasks
│       │   │   │   ├── RepaymentReminderScheduler.kt  # Daily 7 AM
│       │   │   │   ├── OverduePaymentScheduler.kt     # Daily 8 AM
│       │   │   │   └── MaturityWarningScheduler.kt    # Weekly Monday 6 AM
│       │   │   │
│       │   │   ├── notification/            # Channel-specific senders
│       │   │   │   ├── EmailNotificationSender.kt   # SendGrid / AWS SES
│       │   │   │   ├── SmsNotificationSender.kt     # Twilio / Africa's Talking
│       │   │   │   └── InAppNotificationSender.kt
│       │   │   │
│       │   │   └── util/                    # Helpers
│       │   │       ├── InterestCalculator.kt  # 3 interest model implementations
│       │   │       ├── LoanCodeGenerator.kt   # Auto-generate LNMH090224-style codes
│       │   │       ├── InvestorCodeGenerator.kt
│       │   │       ├── SlugGenerator.kt       # Tenant slug from org name
│       │   │       └── CurrencyUtil.kt
│       │   │
│       │   └── resources/
│       │       ├── application.yml           # Default config
│       │       ├── application-dev.yml       # Dev profile
│       │       ├── application-staging.yml   # Staging profile
│       │       ├── application-prod.yml      # Production profile
│       │       ├── db/migration/             # Flyway migrations
│       │       │   ├── V1__create_tenants_and_plans_tables.sql
│       │       │   ├── V2__create_users_table.sql
│       │       │   ├── V3__create_investors_table.sql
│       │       │   ├── V4__create_loans_table.sql
│       │       │   ├── V5__create_repayment_schedules_table.sql
│       │       │   ├── V6__create_payments_table.sql
│       │       │   ├── V7__create_notifications_table.sql
│       │       │   ├── V8__create_audit_logs_table.sql
│       │       │   ├── V9__create_tasks_table.sql
│       │       │   ├── V10__create_exchange_rates_table.sql
│       │       │   ├── V11__create_loan_documents_table.sql
│       │       │   └── V12__seed_subscription_plans.sql
│       │       └── templates/               # Email/notification templates
│       │           ├── repayment-reminder.html
│       │           ├── overdue-alert.html
│       │           ├── payment-confirmation.html
│       │           ├── welcome-investor.html
│       │           └── tenant-welcome.html   # Welcome email for new org signup
│       │
│       └── test/
│           └── kotlin/com/credilink/
│               ├── tenant/                  # Multi-tenancy tests
│               │   ├── TenantIsolationTest.kt  # Verify cross-tenant data isolation
│               │   └── PlanEnforcementTest.kt  # Verify plan limits
│               ├── controller/              # @WebMvcTest controller tests
│               │   ├── AuthControllerTest.kt
│               │   ├── TenantControllerTest.kt
│               │   ├── InvestorControllerTest.kt
│               │   └── LoanControllerTest.kt
│               ├── service/                 # Unit tests with MockK
│               │   ├── AuthServiceTest.kt
│               │   ├── TenantServiceTest.kt
│               │   ├── LoanServiceTest.kt
│               │   ├── RepaymentServiceTest.kt
│               │   └── InterestCalculatorTest.kt
│               ├── repository/              # @DataJpaTest with Testcontainers
│               │   ├── LoanRepositoryTest.kt
│               │   └── InvestorRepositoryTest.kt
│               └── integration/             # @SpringBootTest full integration
│                   ├── TenantSignupIntegrationTest.kt
│                   ├── LoanLifecycleIntegrationTest.kt
│                   └── PaymentApprovalIntegrationTest.kt
│
├── frontend/                                # React (TypeScript) application
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── tsconfig.json
│   ├── tsconfig.node.json
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── postcss.config.js
│   ├── components.json                      # shadcn/ui config
│   ├── index.html
│   ├── docker/
│   │   └── Dockerfile                       # Frontend Docker image (nginx)
│   ├── public/
│   │   └── favicon.ico
│   ├── e2e/                                 # Playwright E2E tests
│   │   ├── playwright.config.ts
│   │   ├── fixtures/
│   │   │   └── auth.setup.ts               # Shared auth state
│   │   └── tests/
│   │       ├── auth.spec.ts
│   │       ├── tenant-signup.spec.ts
│   │       ├── investor-onboarding.spec.ts
│   │       ├── loan-creation.spec.ts
│   │       └── payment-recording.spec.ts
│   └── src/
│       ├── main.tsx                         # React entry point
│       ├── App.tsx                          # Root component with router provider
│       ├── vite-env.d.ts
│       │
│       ├── api/                             # API layer
│       │   ├── client.ts                    # Axios instance with JWT + tenant interceptors
│       │   ├── auth.api.ts                  # Auth + signup endpoints
│       │   ├── tenant.api.ts                # Tenant settings, plan usage
│       │   ├── users.api.ts                 # User + invite endpoints
│       │   ├── investors.api.ts
│       │   ├── loans.api.ts
│       │   ├── payments.api.ts
│       │   ├── notifications.api.ts
│       │   ├── tasks.api.ts
│       │   ├── dashboard.api.ts
│       │   └── reports.api.ts
│       │
│       ├── components/                      # Reusable UI components
│       │   ├── ui/                          # shadcn/ui primitives (auto-generated)
│       │   │   ├── button.tsx
│       │   │   ├── input.tsx
│       │   │   ├── dialog.tsx
│       │   │   ├── select.tsx
│       │   │   ├── table.tsx
│       │   │   ├── card.tsx
│       │   │   ├── badge.tsx
│       │   │   ├── toast.tsx
│       │   │   ├── dropdown-menu.tsx
│       │   │   ├── tabs.tsx
│       │   │   ├── form.tsx
│       │   │   ├── sonner.tsx
│       │   │   └── ...
│       │   │
│       │   ├── layout/                      # App shell
│       │   │   ├── AppLayout.tsx            # Sidebar + Header + Outlet
│       │   │   ├── Sidebar.tsx              # Role-aware navigation
│       │   │   ├── Header.tsx               # Tenant name, user menu, notifications
│       │   │   ├── Footer.tsx
│       │   │   └── MobileNav.tsx            # Responsive drawer nav
│       │   │
│       │   ├── common/                      # Shared components
│       │   │   ├── DataTable.tsx            # Generic data table with pagination/sort/filter
│       │   │   ├── StatusBadge.tsx          # Loan/payment status badges
│       │   │   ├── CurrencyDisplay.tsx      # Formatted currency with symbol
│       │   │   ├── FileUpload.tsx           # KYC / proof-of-payment uploader
│       │   │   ├── ConfirmDialog.tsx        # Reusable confirmation modal
│       │   │   ├── PlanLimitBanner.tsx      # "Upgrade to add more investors" banner
│       │   │   ├── EmptyState.tsx
│       │   │   ├── LoadingSpinner.tsx
│       │   │   └── PageHeader.tsx
│       │   │
│       │   ├── dashboard/                   # Dashboard widgets
│       │   │   ├── PortfolioSummaryCard.tsx
│       │   │   ├── OverdueLoansWidget.tsx
│       │   │   ├── UpcomingRepaymentsWidget.tsx
│       │   │   ├── RecentActivityFeed.tsx
│       │   │   ├── CollectionRateChart.tsx
│       │   │   └── CashFlowChart.tsx
│       │   │
│       │   ├── investors/                   # Investor components
│       │   │   ├── InvestorForm.tsx
│       │   │   ├── NextOfKinForm.tsx
│       │   │   ├── KycDocumentList.tsx
│       │   │   └── InvestorProfileCard.tsx
│       │   │
│       │   ├── loans/                       # Loan components
│       │   │   ├── LoanForm.tsx
│       │   │   ├── LoanDetailCard.tsx
│       │   │   ├── RepaymentScheduleTable.tsx
│       │   │   ├── InterestModelSelector.tsx
│       │   │   └── LoanStatusTimeline.tsx
│       │   │
│       │   └── payments/                    # Payment components
│       │       ├── RecordPaymentForm.tsx
│       │       ├── PaymentApprovalCard.tsx
│       │       └── PaymentHistoryTable.tsx
│       │
│       ├── pages/                           # Route-level page components
│       │   ├── auth/
│       │   │   ├── LoginPage.tsx
│       │   │   ├── SignupPage.tsx            # Org registration (tenant creation)
│       │   │   ├── ForgotPasswordPage.tsx
│       │   │   ├── ResetPasswordPage.tsx
│       │   │   └── InviteAcceptPage.tsx      # Accept staff invite + set password
│       │   │
│       │   ├── dashboard/
│       │   │   ├── AdminDashboardPage.tsx
│       │   │   ├── LoanOfficerDashboardPage.tsx
│       │   │   ├── FinanceDashboardPage.tsx
│       │   │   └── InvestorDashboardPage.tsx
│       │   │
│       │   ├── investors/
│       │   │   ├── InvestorListPage.tsx
│       │   │   ├── InvestorDetailPage.tsx
│       │   │   └── InvestorOnboardingPage.tsx
│       │   │
│       │   ├── loans/
│       │   │   ├── LoanListPage.tsx
│       │   │   ├── LoanDetailPage.tsx
│       │   │   └── CreateLoanPage.tsx
│       │   │
│       │   ├── payments/
│       │   │   ├── PaymentListPage.tsx
│       │   │   └── PendingApprovalPage.tsx
│       │   │
│       │   ├── tasks/
│       │   │   └── TaskListPage.tsx
│       │   │
│       │   ├── notifications/
│       │   │   └── NotificationListPage.tsx
│       │   │
│       │   ├── reports/
│       │   │   └── ReportsPage.tsx
│       │   │
│       │   ├── settings/
│       │   │   ├── ProfileSettingsPage.tsx
│       │   │   ├── TenantSettingsPage.tsx    # Org settings (Owner/Admin)
│       │   │   └── SubscriptionPage.tsx      # Plan usage + upgrade (Owner)
│       │   │
│       │   └── errors/
│       │       ├── NotFoundPage.tsx
│       │       └── UnauthorizedPage.tsx
│       │
│       ├── routes/                          # React Router v6 config
│       │   ├── index.tsx                    # createBrowserRouter definition
│       │   ├── ProtectedRoute.tsx           # Auth + role + tenant guard
│       │   └── role-routes.ts              # Route definitions per role
│       │
│       ├── hooks/                           # Custom React hooks
│       │   ├── useAuth.ts                   # Auth state + actions (login, logout, signup)
│       │   ├── useTenant.ts                 # Tenant info, plan usage, limits check
│       │   ├── useInvestors.ts
│       │   ├── useLoans.ts
│       │   ├── usePayments.ts
│       │   ├── useNotifications.ts
│       │   ├── useTasks.ts
│       │   ├── useDashboard.ts
│       │   └── useDebounce.ts
│       │
│       ├── stores/                          # Zustand state stores
│       │   ├── auth.store.ts               # Auth tokens, current user, role, tenantId
│       │   ├── tenant.store.ts             # Tenant info, plan tier, usage limits
│       │   ├── notification.store.ts       # In-app notification state
│       │   └── ui.store.ts                 # Sidebar collapse, theme, modals
│       │
│       ├── schemas/                         # Zod validation schemas
│       │   ├── auth.schema.ts              # Login, signup, password reset validation
│       │   ├── tenant.schema.ts            # Org settings validation
│       │   ├── investor.schema.ts
│       │   ├── loan.schema.ts
│       │   ├── payment.schema.ts
│       │   ├── task.schema.ts
│       │   └── common.schema.ts            # Shared schemas (email, phone, currency)
│       │
│       ├── types/                           # TypeScript type definitions
│       │   ├── api.types.ts                # ApiResponse<T>, PaginatedResponse<T>
│       │   ├── auth.types.ts               # User, Role, AuthState
│       │   ├── tenant.types.ts             # Tenant, SubscriptionPlan, PlanUsage
│       │   ├── investor.types.ts
│       │   ├── loan.types.ts
│       │   ├── payment.types.ts
│       │   ├── notification.types.ts
│       │   ├── task.types.ts
│       │   └── dashboard.types.ts
│       │
│       ├── lib/                             # Utility library
│       │   ├── utils.ts                     # cn() helper for Tailwind class merging
│       │   ├── constants.ts                 # App-wide constants, role permissions, plan limits
│       │   ├── currency.ts                  # Currency formatting helpers
│       │   ├── date.ts                      # date-fns wrappers
│       │   └── query-keys.ts               # TanStack Query key factory
│       │
│       └── styles/
│           └── globals.css                  # Tailwind directives + CSS variables
│
├── docker-compose.yml                       # Full-stack local development
├── docker-compose.prod.yml                  # Production compose
├── .env.example                             # Environment variable template
├── .gitignore
├── CLAUDE.md                                # Claude Code project instructions
└── README.md
```

---

## 4. Backend Implementation Plan

### 4.1 Project Setup — Skill: `gradle-kotlin`

- Initialize Spring Boot 3.x project with Kotlin 1.9+
- Gradle Kotlin DSL (`build.gradle.kts`) with dependencies:
  - `spring-boot-starter-web`, `spring-boot-starter-data-jpa`, `spring-boot-starter-security`
  - `spring-boot-starter-validation`, `spring-boot-starter-mail`
  - `springdoc-openapi-starter-webmvc-ui` (Swagger)
  - `postgresql` driver, `flyway-core` for migrations
  - `jjwt-api`, `jjwt-impl`, `jjwt-jackson` for JWT
  - `mockk`, `springmockk` for testing
  - `testcontainers` for integration tests
- Kotlin compiler options: `-Xjsr305=strict` for null-safety with Spring

### 4.2 Multi-Tenancy Infrastructure — Skill: `multi-tenancy`, `clean-architecture`

- `TenantContext` — ThreadLocal storing current `tenantId` (UUID), cleared after each request
- `TenantFilter` — Servlet filter that:
  1. Extracts `tenantId` claim from JWT
  2. Sets `TenantContext.setCurrentTenant(tenantId)`
  3. Clears context in `finally` block
- `TenantAwareBaseEntity` — extends `BaseEntity`, adds `@Column(name = "tenant_id") tenantId: UUID`
- All tenant-scoped repositories include `AND tenant_id = :tenantId` in queries (via `@Query` or Specifications)
- `PlanEnforcementService` — before creating investors, loans, or users, checks:
  - Current count vs. plan limit
  - Throws `PlanLimitExceededException` if limit reached

### 4.3 Entity Design — Skill: `jpa-entities`

- **Global entities** (`BaseEntity` only): `Tenant`, `SubscriptionPlan`
- **Tenant-scoped entities** (`TenantAwareBaseEntity`): all others
- All entities use UUID PK, `FetchType.LAZY`, JPA auditing
- `AuditLog` is append-only — no UPDATE or DELETE
- Sensitive fields use `@Convert(converter = EncryptionConverter::class)` for AES-256

**New entities for SaaS:**

| Entity | Key Fields |
|--------|-----------|
| `Tenant` | id, name, slug, subscriptionTier, status, ownerUserId, createdAt |
| `SubscriptionPlan` | id, tier, maxInvestors, maxLoans, maxUsers, features (JSONB), monthlyPrice |

**Updated Role enum:**
- `OWNER` — tenant super-admin (can manage subscription, org settings, all ADMIN capabilities)
- `ADMIN` — full operational access within tenant
- `LOAN_OFFICER` — day-to-day loan management
- `FINANCE` — payment approvals, reconciliation, reports
- `INVESTOR` — read-only self-service portal

### 4.4 API Design — Skill: `spring-rest-api`, `api-spec`

- RESTful endpoints under `/api/v1/{resource}`
- Consistent response envelope: `ApiResponse<T>(data, message, status, errors, pagination)`
- All tenant-scoped endpoints require valid JWT with `tenantId` claim
- Method-level security: `@PreAuthorize("hasRole('ADMIN')")` etc.
- OpenAPI docs auto-generated via SpringDoc at `/swagger-ui.html`

**New SaaS endpoints:**

| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/api/v1/tenants/signup` | Public | Register new org + first admin |
| GET | `/api/v1/tenants/me` | Owner, Admin | Get current tenant details |
| PUT | `/api/v1/tenants/me` | Owner | Update org settings |
| GET | `/api/v1/tenants/me/usage` | Owner, Admin | Plan usage (investors, loans, users count vs limit) |
| POST | `/api/v1/users/invite` | Owner, Admin | Invite staff member to tenant |
| POST | `/api/v1/users/accept-invite` | Public (with invite token) | Accept invite + set password |

### 4.5 Architecture — Skill: `clean-architecture`, `springboot-kotlin`

- **Controller layer**: HTTP concerns only — validation, mapping, delegation to service
- **Service layer**: All business logic, `@Transactional` boundaries, plan enforcement
- **Repository layer**: Spring Data JPA interfaces with tenant-scoped queries
- **Mapper layer**: Entity ↔ DTO conversion (manual extension functions)
- Constructor injection everywhere (no `@Autowired` field injection)
- Sealed classes for domain errors, data classes for DTOs

### 4.6 Database Schema — Skill: `database-design`

- PostgreSQL 16+ with UUID primary keys (`gen_random_uuid()`)
- All timestamps as `TIMESTAMPTZ`
- snake_case column naming
- Flyway migrations V1–V12 (V1 = tenants + plans, V12 = seed plans)
- Composite indexes on `(tenant_id, ...)` for all tenant-scoped tables
- Indexes: `(tenant_id, investor_id)` on loans, `(tenant_id, status)` on loans, `(tenant_id, loan_id, due_date)` on repayment_schedules

### 4.7 Interest Calculations

Three models implemented in `InterestCalculator.kt`:

| Model | Formula |
|-------|---------|
| Compounded Bullet | `maturityAmount = principal * (1 + annualRate/12)^tenorMonths` |
| Non-Compound Monthly | `monthlyInterest = principal * monthlyRate; total = monthlyInterest * tenorMonths` |
| Non-Compound Bullet | `totalInterest = principal * annualRate * (tenorMonths/12)` |

---

## 5. Frontend Implementation Plan

### 5.1 Project Setup — Skills: `shadcn-ui`, `tailwind-patterns`

- Vite + React 18 + TypeScript (strict mode)
- pnpm as package manager
- Tailwind CSS with CSS variables for theming (shadcn defaults)
- shadcn/ui initialized via `components.json`
- `cn()` utility from `clsx` + `tailwind-merge` in `src/lib/utils.ts`
- Mobile-first responsive design

### 5.2 Routing — Skill: `react-router`

- `createBrowserRouter` with data router pattern
- Nested layout routes with `<Outlet />`
- `ProtectedRoute` component checking auth state + role + tenant status
- Route structure:
  - `/signup` — public org registration
  - `/login`, `/forgot-password`, `/reset-password` — public
  - `/invite/:token` — accept staff invite (public with token)
  - `/dashboard` — redirects to role-specific dashboard
  - `/investors/**` — Admin, Loan Officer
  - `/loans/**` — Admin, Loan Officer, Finance (view)
  - `/payments/**` — Finance
  - `/tasks` — Admin, Loan Officer, Finance
  - `/reports` — Admin, Finance
  - `/notifications` — all authenticated users
  - `/settings/profile` — all authenticated users
  - `/settings/organization` — Owner, Admin
  - `/settings/subscription` — Owner
  - `/portal/*` — Investor-only routes (own data)
- Lazy loading via `React.lazy()` for all page components

### 5.3 State Management — Skill: `zustand-store-ts`

- **`auth.store.ts`**: Access token (in-memory), user profile, role, tenantId
- **`tenant.store.ts`**: Tenant name, slug, plan tier, usage counts, feature flags
- **`notification.store.ts`**: Unread count, in-app notification list
- **`ui.store.ts`**: Sidebar collapsed state, active theme
- Zustand with `subscribeWithSelector` middleware
- Individual selectors exported

### 5.4 Server State — Skill: `tanstack-query`

- TanStack Query v5 for all API data fetching
- Query key factory in `src/lib/query-keys.ts`
- Mutations with cache invalidation on success
- Optimistic updates for status changes

### 5.5 Forms — Skills: `react-hook-form`, `zod`

- React Hook Form + Zod for all forms
- shadcn `<Form>` component wrapping React Hook Form
- Key forms:
  - **Org signup**: org name, admin email, password, plan selection
  - **Investor onboarding**: multi-step (profile → next-of-kin → KYC upload)
  - **Loan creation**: dynamic fields based on interest model selection
  - **Payment recording**: amount, method, reference, proof-of-payment upload
  - **Staff invite**: email, role selection
  - **Login**: email + password

### 5.6 Plan Enforcement (Frontend)

- `useTenant` hook exposes: `canCreateInvestor()`, `canCreateLoan()`, `canInviteUser()`, etc.
- `PlanLimitBanner` component shown when approaching or at limit
- Disabled "Create" buttons with tooltip when limit reached
- Subscription page shows usage bars (e.g., "3 of 5 investors used")

### 5.7 Testing — Skills: `vitest-rtl`, `playwright`

- **Unit/Component tests**: Vitest + React Testing Library
- **E2E tests**: Playwright (including tenant signup flow)

---

## 6. Shared Conventions & Skills Applied

### Git Workflow — Skill: `commit-messages`

- **Branching**: `main` → `develop` → `feature/*`, `hotfix/*`
- **Commits**: Conventional Commits format
- PR required for all merges to `develop`, minimum 1 reviewer

### Code Review — Skills: `pr-review`, `typescript-review`, `kotlin-review`, `code-smells`, `performance-review`

- PR checklist:
  - Type safety (no `any` in TypeScript, proper null handling in Kotlin)
  - No N+1 queries (check JPA fetch strategies)
  - **Tenant isolation verified** (every query scoped by tenant_id)
  - No sensitive data in logs or error responses
  - Plan limits enforced for create operations
  - Tests included for new business logic

### API Documentation — Skill: `api-spec`

- SpringDoc OpenAPI auto-generated from controller annotations
- Swagger UI available at `/swagger-ui.html` in dev/staging

### Security — Skill: `security-audit`

Applied at every phase (see Section 12 for full checklist).

---

## 7. Phase 1: Core Platform (MVP) — Weeks 1-8

### Week 1-2: Foundation

| Task | Skills Applied |
|------|---------------|
| Backend project scaffolding (Spring Boot + Kotlin + Gradle) | `gradle-kotlin`, `springboot-kotlin` |
| Multi-tenancy infrastructure (TenantContext, TenantFilter, TenantAwareBaseEntity) | `multi-tenancy`, `clean-architecture` |
| Database schema design + Flyway migrations (V1-V6, V12 seed) | `database-design`, `jpa-entities` |
| JPA entities: Tenant, SubscriptionPlan, User, Investor, NextOfKin, KycDocument, Loan, RepaymentSchedule | `jpa-entities`, `clean-architecture` |
| EncryptionConverter for sensitive fields | `security-audit` |
| Frontend project scaffolding (Vite + React + TS + Tailwind + shadcn) | `shadcn-ui`, `tailwind-patterns` |
| Docker Compose for local dev (PostgreSQL + backend + frontend) | DevOps |
| `.env.example` with all required variables | `security-audit` |

### Week 3-4: Authentication, Signup & User Management

| Task | Skills Applied |
|------|---------------|
| Spring Security config + JWT filter chain (tenant-aware) | `springboot-kotlin`, `security-audit` |
| Auth endpoints (login, refresh, logout, forgot/reset password) | `spring-rest-api` |
| Tenant signup endpoint (create org + first OWNER user) | `spring-rest-api`, `multi-tenancy` |
| User CRUD + invite flow (Admin/Owner invites staff) | `spring-rest-api`, `jpa-entities` |
| Plan enforcement service (check limits before create) | `multi-tenancy` |
| Signup page (org registration) | `react-hook-form`, `zod`, `shadcn-ui` |
| Login page + auth store + protected routes | `react-hook-form`, `zod`, `zustand-store-ts`, `react-router` |
| Invite accept page (set password for invited staff) | `react-hook-form`, `zod` |
| App layout shell (sidebar with tenant name, header, responsive nav) | `shadcn-ui`, `tailwind-patterns` |
| Axios interceptor for JWT + auto-refresh | `tanstack-query` |
| Global exception handler with structured errors | `spring-rest-api` |

### Week 5-6: Investor Onboarding & Loan Management

| Task | Skills Applied |
|------|---------------|
| Investor CRUD endpoints (tenant-scoped) + next-of-kin + KYC upload | `spring-rest-api`, `jpa-entities` |
| Plan limit check on investor creation | `multi-tenancy` |
| Investor onboarding multi-step form | `react-hook-form`, `zod`, `shadcn-ui` |
| Loan agreement CRUD with 3 interest models (tenant-scoped) | `spring-rest-api`, `springboot-kotlin` |
| Plan limit check on loan creation | `multi-tenancy` |
| Interest calculation engine (`InterestCalculator.kt`) | `springboot-kotlin` |
| Loan creation form with dynamic interest model fields | `react-hook-form`, `zod` |
| Repayment schedule auto-generation service | `springboot-kotlin`, `jpa-entities` |
| PlanLimitBanner component + disabled create buttons at limit | `shadcn-ui` |

### Week 7-8: Dashboards, Audit Trail & Polish

| Task | Skills Applied |
|------|---------------|
| Admin dashboard (portfolio summary, active loans, overdue) — tenant-scoped | `tanstack-query`, `shadcn-ui`, `tailwind-patterns` |
| Loan Officer dashboard (assigned loans, upcoming repayments) | `tanstack-query`, `shadcn-ui` |
| Tenant settings page (org name, settings) — Owner/Admin | `react-hook-form`, `shadcn-ui` |
| Subscription/usage page (plan usage bars, current tier) — Owner | `tanstack-query`, `shadcn-ui` |
| Audit trail service (immutable append-only, tenant-scoped) | `springboot-kotlin`, `jpa-entities` |
| Audit log viewer (Admin only, filterable table) | `tanstack-query`, `shadcn-ui` |
| Responsive testing across breakpoints | `tailwind-patterns` |
| Unit + integration tests (including tenant isolation tests) | `spring-testing`, `vitest-rtl` |
| Error pages (404, 403) | `shadcn-ui` |

**Phase 1 Deliverables:**
- Multi-tenant SaaS with org signup and subscription tiers (Starter/Professional/Enterprise)
- Working auth with 5 roles (Owner, Admin, Loan Officer, Finance, Investor)
- Staff invite flow with email + role assignment
- Investor onboarding with KYC upload and next-of-kin (plan-enforced limits)
- Loan creation with 3 interest models + repayment schedule generation (plan-enforced limits)
- Admin and Loan Officer dashboards (tenant-scoped data)
- Tenant settings and subscription usage pages
- Audit logging for all CRUD operations (tenant-scoped)
- Responsive UI (desktop + mobile)
- Tenant data isolation verified with tests

---

## 8. Phase 2: Automation and Finance — Weeks 9-14

### Week 9-10: Notification System

| Task | Skills Applied |
|------|---------------|
| Notification entity + service + channel senders (tenant-scoped) | `springboot-kotlin`, `jpa-entities` |
| Email templates for reminders, alerts, confirmations | `springboot-kotlin` |
| Scheduled tasks (run across all active tenants) | `springboot-kotlin` |
| SMS integration (gated by plan tier: Professional+) | `springboot-kotlin`, `multi-tenancy` |
| In-app notification bell + list page | `zustand-store-ts`, `tanstack-query`, `shadcn-ui` |
| Notification preferences per user | `react-hook-form`, `zod` |

### Week 11-12: Finance Workflow

| Task | Skills Applied |
|------|---------------|
| Payment recording + approval/rejection workflow | `spring-rest-api`, `springboot-kotlin` |
| Finance role: payment approval queue | `spring-rest-api`, `jpa-entities` |
| Payment approval UI | `tanstack-query`, `shadcn-ui`, `react-hook-form` |
| Finance dashboard (pending approvals, reconciliation, cash flow) | `tanstack-query`, `shadcn-ui` |
| Reconciliation workflow | `springboot-kotlin` |

### Week 13-14: Multi-Currency, Reporting & Billing Prep

| Task | Skills Applied |
|------|---------------|
| Exchange rate entity + service (tenant-scoped) | `springboot-kotlin`, `jpa-entities` |
| Multi-currency (gated by plan: Starter = 1, Pro = 3, Enterprise = unlimited) | `multi-tenancy` |
| Report generation + export (CSV for Starter, PDF+Excel for Pro+) | `springboot-kotlin` |
| Reports page | `tanstack-query`, `shadcn-ui` |
| Stripe integration prep (subscription billing, webhook handling) | `springboot-kotlin` |

**Phase 2 Deliverables:**
- Automated email + SMS + in-app notifications (plan-gated channels)
- Finance workflow: payment approval/rejection
- Multi-currency support (plan-gated limits)
- Report export (plan-gated formats)
- Billing foundation (Stripe integration ready)

---

## 9. Phase 3: Investor Portal & Advanced Features — Weeks 15-20

### Week 15-16: Investor Self-Service Portal

| Task | Skills Applied |
|------|---------------|
| Investor-specific routes + mobile-first layout | `react-router`, `tailwind-patterns` |
| Investor dashboard (personal portfolio, loan details, balances) | `tanstack-query`, `shadcn-ui` |
| Downloadable investor statements (PDF) | `springboot-kotlin` |
| Next-of-kin self-update by investor | `react-hook-form`, `zod` |
| Notification history view | `tanstack-query`, `shadcn-ui` |

### Week 17-18: Task Management, Analytics & Billing

| Task | Skills Applied |
|------|---------------|
| Task CRUD endpoints + assignment + status workflow | `spring-rest-api`, `jpa-entities` |
| Task management UI | `tanstack-query`, `shadcn-ui`, `react-hook-form` |
| Advanced analytics: portfolio risk indicators, collection trends | `springboot-kotlin`, `tanstack-query` |
| Stripe billing integration (checkout, webhooks, plan changes) | `springboot-kotlin` |
| Subscription management page (upgrade/downgrade, billing history) | `shadcn-ui`, `tanstack-query` |

### Week 19-20: 2FA, Data Migration & Hardening

| Task | Skills Applied |
|------|---------------|
| 2FA for Admin + Finance (gated: Pro = Admin only, Enterprise = all) | `springboot-kotlin`, `security-audit` |
| Data migration tool from existing Excel tracker | `springboot-kotlin` |
| E2E test suite (Playwright) including multi-tenant flows | `playwright` |
| Performance optimization (query tuning, tenant-scoped indexes) | `performance-review`, `spring-testing` |
| Security audit + penetration testing prep | `security-audit` |
| Production deployment configuration | `render` |

**Phase 3 Deliverables:**
- Mobile-first investor self-service portal
- Task management for loan officers
- Stripe billing with plan upgrades/downgrades
- 2FA (plan-gated)
- Data migration from Excel
- Full E2E test coverage
- Production-ready deployment

---

## 10. DevOps & Deployment — Skill: `render`

### Docker Compose (Local Development)

```yaml
# docker-compose.yml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: credilink
      POSTGRES_USER: credilink
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]

  backend:
    build: ./backend/docker
    ports: ["8080:8080"]
    depends_on: [db]
    environment:
      SPRING_PROFILES_ACTIVE: dev
      DATABASE_URL: jdbc:postgresql://db:5432/credilink

  frontend:
    build: ./frontend/docker
    ports: ["3000:80"]
    depends_on: [backend]

volumes:
  pgdata:
```

### Production Deployment (Render)

- **Backend**: Docker web service from `backend/docker/Dockerfile`
- **Frontend**: Static site from `frontend/` build output (Vite → `dist/`)
- **Database**: Render Managed PostgreSQL
- **Environment groups**: shared secrets across services
- Blueprint Sync via `render.yaml` in repo root

### CI/CD Pipeline (GitHub Actions)

1. **On PR**: Lint → Test (unit + integration + tenant isolation) → Build → Report
2. **On merge to develop**: Deploy to staging
3. **On merge to main**: Deploy to production
4. **Backend**: `./gradlew check` (lint + test), `./gradlew bootJar` (build)
5. **Frontend**: `pnpm lint`, `pnpm test`, `pnpm build`

---

## 11. Testing Strategy

| Layer | Tool | Scope | Coverage Target |
|-------|------|-------|----------------|
| Backend Unit | JUnit 5 + MockK | Services, calculators, mappers | 80% |
| Backend Integration | @SpringBootTest + Testcontainers | Repository queries, API endpoints | Critical paths |
| Backend Controller | @WebMvcTest | Request/response validation, security | All endpoints |
| Backend Tenant | @SpringBootTest | Cross-tenant data isolation | All tenant-scoped repos |
| Frontend Unit | Vitest + RTL | Components, hooks, stores | 80% |
| Frontend E2E | Playwright | Signup, login, onboarding, loan CRUD | Critical flows |

### Key Test Scenarios

- **Tenant isolation**: Tenant A cannot see Tenant B's investors, loans, payments
- **Plan enforcement**: Starter tier blocked from creating 6th investor; Professional tier allows it
- **Interest calculations**: All 3 models with known expected outputs
- **RBAC enforcement**: Each role can only access permitted endpoints
- **Owner vs Admin**: Owner can manage subscription; Admin cannot
- **Payment approval flow**: Record → Pending → Approve/Reject → Balance update
- **Repayment schedule generation**: Verify correct dates, amounts, periods
- **JWT lifecycle**: Token carries tenantId; refresh works; invalid tenant rejected
- **Signup flow**: Create org → OWNER user → login → invite staff → staff accepts

---

## 12. Security Checklist — Skill: `security-audit`

| Category | Requirement | Phase |
|----------|------------|-------|
| **Tenant Isolation** | Every query filtered by tenant_id — no cross-tenant data leaks | P1 |
| **Tenant Isolation** | JWT tenantId claim validated against user's actual tenant | P1 |
| **Authentication** | JWT with 15-min access + 7-day refresh tokens | P1 |
| **Authentication** | BCrypt password hashing (cost 12) | P1 |
| **Authentication** | Refresh token rotation on use | P1 |
| **Authentication** | 2FA (TOTP) for Admin + Finance (plan-gated) | P3 |
| **Authorization** | RBAC at controller + service + query level | P1 |
| **Authorization** | OWNER role for subscription/org management | P1 |
| **Authorization** | Investor data isolation (own records only within tenant) | P1 |
| **Transport** | HTTPS/TLS 1.3 enforced | P1 |
| **Encryption** | AES-256 at rest for bank details | P1 |
| **Input Validation** | Zod (frontend) + Jakarta Validation (backend) | P1 |
| **API Security** | Rate limiting on auth + signup endpoints | P1 |
| **API Security** | CORS restricted to frontend origin | P1 |
| **Session** | Auto-logout after inactivity | P1 |
| **Audit** | Immutable audit log for all actions (tenant-scoped) | P1 |
| **Plan Enforcement** | Usage limits checked server-side (not just UI) | P1 |
| **Dependencies** | Regular vulnerability scanning | All |
| **Secrets** | No secrets in code — all via environment variables | All |
| **File Upload** | Validate MIME types, size limits, tenant-scoped storage paths | P1 |
| **Error Handling** | No stack traces, tenant IDs, or sensitive data in error responses | P1 |

---

## 13. Skills Reference Matrix

Complete mapping of all applicable skills from `~/.claude/skills/` to project areas:

| Skill | Category | Applied To |
|-------|----------|-----------|
| `springboot-kotlin` | Backend | Project structure, services, config |
| `spring-rest-api` | Backend | All REST endpoints |
| `spring-testing` | Backend | Unit + integration tests |
| `gradle-kotlin` | Backend | Build configuration |
| `jpa-entities` | Backend | All entity design |
| `spring-rabbitmq` | Backend | Future: async notification processing |
| `spring-redis` | Backend | Future: caching layer |
| `clean-architecture` | Architecture | Layer separation, dependency rules |
| `database-design` | Architecture | PostgreSQL schema, indexes, migrations |
| `multi-tenancy` | Architecture | **Core: tenant_id discriminator, plan enforcement** |
| `microservices` | Architecture | Future: if splitting services |
| `event-driven` | Architecture | Future: CQRS for audit/notifications |
| `caching-strategies` | Architecture | Future: dashboard + report caching |
| `shadcn-ui` | Frontend | All UI components |
| `tailwind-patterns` | Frontend | Styling, responsive design |
| `tanstack-query` | Frontend | All server state management |
| `zustand-store-ts` | Frontend | Auth, tenant, UI, notification client state |
| `react-hook-form` | Frontend | All forms |
| `zod` | Frontend | All form + API validation schemas |
| `react-router` | Frontend | Routing, protected routes, lazy loading |
| `vitest-rtl` | Frontend | Component + hook tests |
| `playwright` | Frontend | E2E critical flow tests |
| `framer-motion` | Frontend | Page transitions, micro-interactions |
| `react-i18next` | Frontend | Future: multi-language support |
| `sentry-react` | Frontend | Future: error tracking |
| `security-audit` | Security | All phases — continuous |
| `api-spec` | Documentation | OpenAPI spec generation |
| `changelog` | Documentation | Release changelogs |
| `adr` | Product | Architecture decision records |
| `commit-messages` | Git | Conventional commits |
| `pr-review` | Code Review | All pull requests |
| `typescript-review` | Code Review | Frontend PR reviews |
| `kotlin-review` | Code Review | Backend PR reviews |
| `code-smells` | Code Review | Continuous quality |
| `performance-review` | Code Review | Pre-release optimization |
| `render` | DevOps | Production deployment |
| `observability` | Operations | Logging, metrics, tracing |
| `incident-response` | Operations | Production incident handling |
| `runbook` | Documentation | Operational procedures |
| `user-stories` | Product | Feature specification |
| `prd` | Product | Requirements reference |
| `technical-spec` | Product | Design documents |
