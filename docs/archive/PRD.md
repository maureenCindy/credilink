# RepayIntel
## Investor-Funded Loan Management Platform — Product Requirements Document

| | |
|---|---|
| **Document Version** | 4.0 |
| **Date** | March 2026 |
| **Classification** | Confidential |
| **Audience** | Stakeholders, Product Team, Engineering |
| **Status** | Current (reflects implemented state) |

---

## Change Log

| Version | Date | Changes |
|---|---|---|
| 3.0 | Mar 2026 | See `V3_PRD.md` for prior history |
| **4.0** | **Mar 2026** | **Complete rewrite reflecting the functional codebase as built. Covers: 8-entity permission model (added `analytics`), calendar-centric dashboard redesign for staff and owner, dedicated Analytics page with permission-gated access, PermissionRoute-based frontend access control, task system with parent/child hierarchy and comments/attachments/reminders, investor payment methods and import/export, comms configuration (email/SMS), billing integration, exchange rate management, 10 report types with CSV/PDF export, 2FA (TOTP) support, and calendar views (week/month/quarter).** |

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Problem Statement](#2-problem-statement)
3. [Product Vision & SaaS Model](#3-product-vision--saas-model)
4. [Subscription Plans & Limits](#4-subscription-plans--limits)
5. [Multi-Tenancy Architecture](#5-multi-tenancy-architecture)
6. [User Roles & Permissions](#6-user-roles--permissions)
   - 6.1 Role Overview
   - 6.2 Owner Permissions
   - 6.3 Staff Groups & Feature Permissions
   - 6.4 Feature Permission Matrix
   - 6.5 Field-Level Permissions
7. [Authentication & Onboarding](#7-authentication--onboarding)
   - 7.1 Authentication Methods
   - 7.2 Session Management
   - 7.3 Owner Onboarding Flow
   - 7.4 Staff Onboarding Flow
8. [Feature Requirements](#8-feature-requirements)
   - 8.1 Investor Profile Management
   - 8.2 Investor Payment Methods
   - 8.3 Investor Import & Export
   - 8.4 Loan Agreement Management
   - 8.5 Loan Agreement Document Workflow
   - 8.6 Repayment Schedule & Task Workflow
   - 8.7 Task Management System
   - 8.8 Payment Processing
   - 8.9 Owner Dashboard & Analytics
   - 8.10 Staff Dashboard
   - 8.11 Calendar System
   - 8.12 Exchange Rate Management
   - 8.13 Notifications & Alerts
   - 8.14 Reports & Export
   - 8.15 Audit Trail
   - 8.16 Communications Configuration
   - 8.17 Workspace Settings
9. [Data Model](#9-data-model)
10. [API Reference](#10-api-reference)
11. [Non-Functional Requirements](#11-non-functional-requirements)
12. [Landing Page](#12-landing-page)
13. [Legal Pages](#13-legal-pages)
14. [Glossary](#14-glossary)

---

## 1. Executive Summary

RepayIntel is a multi-tenant SaaS platform that centralizes and automates the full lifecycle of investor-funded loan management. It is built for individuals, businesses, and organizations that raise capital from private investors and need a structured, auditable, and efficient way to manage loan agreements, repayment schedules, staff task workflows, and portfolio visibility.

The platform replaces ad hoc spreadsheet tracking with a role-based, subscription-gated web application that automates repayment scheduling, manages task workflows with comments and attachments, captures proof of payment, and provides owners with real-time insight into portfolio health through a dedicated analytics dashboard and calendar-centric operational views.

**Key capabilities as built:**
- Full investor lifecycle management with KYC documents, next-of-kin, payment methods, and bulk import/export
- Loan agreements with three interest models and configurable document workflows
- Task system with parent/child hierarchy, comments, attachments, reminders, and group-based assignment
- Calendar-centric dashboards with week, month, and quarter views for both staff and owners
- Portfolio analytics with 11 metric categories including health scores and cash flow forecasting
- 10 report types exportable to CSV and PDF
- 8-entity permission model with tier-based field visibility
- Exchange rate management for multi-currency operations
- Configurable email and SMS communications
- Two-factor authentication (TOTP) support

---

## 2. Problem Statement

Individuals and organizations that raise capital from private investors typically manage these arrangements through spreadsheets, email threads, and messaging apps. As the number of investors and loan agreements grows, this approach creates compounding operational problems:

- No centralized view of outstanding balances, upcoming repayments, or portfolio exposure
- Missed or late repayment follow-ups causing cash flow disruptions and investor distrust
- No structured workflow for staff to process, document, and verify repayments
- Lack of audit trails exposing the organization to disputes and governance risk
- Inconsistent or missing documentation of disbursements and payment proof
- Privacy risks when sensitive investor data is shared too broadly with staff
- No liquidity insight — owners cannot see in real time whether they have capacity to repay or borrow further

RepayIntel solves each of these problems through automation, role-based access, and dashboards designed to create daily operational habits around repayment management.

---

## 3. Product Vision & SaaS Model

RepayIntel is delivered as a cloud-hosted, subscription-based SaaS product. Each subscribing customer (an **Owner**) operates within an isolated workspace (tenant). The Owner manages their own investors, loans, staff, and configurations independently of all other tenants on the platform.

**Core value proposition per user type:**

- **Owners** get a command centre for their entire loan portfolio — real-time exposure, health scoring, cash flow forecasting, calendar views of obligations, staff accountability, and analytics.
- **Staff** get a calendar-centric task workflow — they see exactly what's due, by when, and can manage tasks with comments, attachments, and reminders.
- **Investors** *(Phase 3)* get a self-service read-only portal to view their own loan data and statements.

---

## 4. Subscription Plans & Limits

| Feature | Starter | Pro | Max |
|---|---|---|---|
| Investors | 2 | 5 | Unlimited |
| Active Loans | 2 | 10 | Unlimited |
| Staff Accounts | 1 | 4 | Unlimited |
| Dashboards | Basic KPIs | Full Analytics | Full + Advanced |
| Audit Logs | No | Limited | Full immutable audit trail |
| Reports & Export | No | CSV | CSV + PDF |
| Multi-currency | No | Yes | Yes |
| Field-Level Permissions | No | Preset tiers only | Preset tiers + granular overrides |
| Investor Portal | No | No | Yes (Phase 3) |

**Enforcement rules:**
- Limits are checked at the point of creation (e.g. creating a new investor, loan, or staff account)
- If a limit is reached, a clear upgrade prompt is shown and the creation is blocked
- Existing records are never deleted or locked on downgrade — they become read-only until count falls within the lower tier
- Usage statistics are available via the tenant API (`/api/v1/tenants/me/usage`)

---

## 5. Multi-Tenancy Architecture

Each Owner account represents a **tenant**. Isolation rules:

- All core data entities carry a `tenant_id` foreign key
- All API queries are scoped to the authenticated user's `tenant_id` at the service layer
- Staff accounts belong to exactly one tenant
- File uploads are stored in tenant-scoped paths
- Audit logs are isolated per tenant
- Base entity class `TenantAwareBaseEntity` enforces tenant scoping at the JPA level

---

## 6. User Roles & Permissions

### 6.1 Role Overview

| Role | Description |
|---|---|
| **Owner** | The subscribing account holder. Full access to all workspace features, configuration, billing, and staff management. |
| **Staff** | An invited user with permissions scoped by their assigned Staff Group. |
| **Investor** *(Phase 3)* | Read-only self-service portal user. |

### 6.2 Owner Permissions

The Owner has unrestricted access to all features including:
- Investor management (CRUD, KYC, next-of-kin, payment methods, import/export)
- Loan lifecycle management (create, activate, close, delete)
- Repayment schedule management
- Staff invitation, group creation, and permission assignment
- Task creation, assignment, and management
- Payment approval and rejection
- Dashboard, analytics, calendar, and reports
- Audit log review
- Workspace configuration, comms config, exchange rates
- Billing and subscription management

### 6.3 Staff Groups & Feature Permissions

Owners create named Staff Groups and assign **entity-based** feature permissions. Each group has an identity (name, description, colour) and two permission layers: **Feature Access** and **Field Visibility**.

#### Entity-Based Access Model

Permissions are organized by **8 entities**, each with a master toggle and action-level checkboxes:

| Entity | Available Actions | Dependencies |
|---|---|---|
| **Investors** | View List, View Profile, Create, Edit, Export | Edit → View Profile, Create → View Profile |
| **Loans** | View List, View Detail, Create, Edit, Change Status, Export | Edit → View Detail, Create → View Detail, Change Status → View Detail |
| **Repayments** | View Schedule, Record Payment, Upload Proof, Export | Record Payment → View Schedule, Upload Proof → View Schedule |
| **Payments** | View, Approve, Reject, Export | Approve → View, Reject → View |
| **Tasks** | View Own, View All, Create, Mark Complete | Create → View Own, Mark Complete → View Own |
| **Analytics** | View | — |
| **Reports** | View, Export CSV, Export PDF | — |
| **Audit Logs** | View | — |

**Dependency auto-enabling:** When an action is enabled that depends on another, the dependency is automatically enabled. Disabling a dependency also disables all dependent actions.

#### Group Identity

Each Staff Group has:
- **Name** (required)
- **Description** (optional)
- **Colour** — one of 8 options: blue, emerald, violet, amber, rose, cyan, slate, orange

### 6.4 Feature Permission Matrix

| Entity / Feature | Owner | Staff (entity enabled) | Staff (entity disabled) |
|---|---|---|---|
| Investors | Full CRUD | Action-scoped + field-scoped | Hidden |
| Loans | Full CRUD | Action-scoped + field-scoped | Hidden |
| Repayments | Full | Action-scoped | No access |
| Payments | Full | Action-scoped | No access |
| Tasks | Full | Action-scoped | No access |
| Analytics | Full | View (if enabled) | No access |
| Reports | Full | Action-scoped | No access |
| Audit Logs | Full | View (if enabled) | No access |
| Staff management | Full | No access | No access |
| Workspace settings | Full | No access | No access |

### 6.5 Field-Level Permissions

For each entity enabled in Feature Access, the Owner controls which data fields are visible via **tier-based presets**:

**Tier order:** `None` → `Reference` → `Basic` → `Standard` → `Full`

**Investor field tiers:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Reference` | Investor Code |
| `Basic` | + Full Name, Email |
| `Standard` | + Phone, Address, Currency |
| `Full` | + National ID, Bank Details, Tax ID, KYC Docs, Next of Kin |

**Loan field tiers:**

| Tier | Fields Included |
|---|---|
| `None` | No fields visible |
| `Reference` | Loan Code, Status |
| `Basic` | + Investor, Disbursement Date, Maturity Date |
| `Standard` | + Principal, Interest Rate, Monthly Repayment |
| `Full` | + Proceeds, Effective Rate, Total Interest, Notes |

**Repayment, Payment, Task field tiers** follow similar progressive disclosure patterns from Reference through Full.

**Backend enforcement:**
- Field filtering is applied at the DTO serialization layer via `ResponseShaper`
- `PermissionRegistry` is the single source of truth for all entity definitions, actions, fields, and tiers
- Registry integrity is validated at application startup via `PermissionRegistryValidator`
- Owner users always receive full entities — field permissions only apply to Staff

---

## 7. Authentication & Onboarding

### 7.1 Authentication Methods

- **Email + OTP** — one-time password sent to registered email via `OtpService`
- **Google OAuth 2.0** — via `GoogleAuthService`
- **Two-Factor Authentication (TOTP)** — optional TOTP-based 2FA via `TotpService` with setup, verify, and disable endpoints
- Staff accounts are invited via unique invitation links and authenticate via OTP

### 7.2 Session Management

- JWT-based sessions with access tokens and refresh tokens
- Refresh token rotation enforced on every refresh
- All tokens transmitted via HTTPS only
- Logout invalidates the refresh token

### 7.3 Owner Onboarding Flow

After a new Owner authenticates, they are directed to a structured onboarding wizard:

```
Step 1 — Welcome Screen (informational)
Step 2 — Workspace Setup (REQUIRED)
Step 3 — Agreement Template (REQUIRED)
Step 4 — Staff Groups Setup (OPTIONAL)
Step 5 — Invite Staff (OPTIONAL)
Step 6 — Setup Complete
```

**Step 2 — Workspace Setup:** Captures workspace name, country, time zone, default currency, notification channel, date format, number format.

**Step 3 — Agreement Template:** Owner selects one of three modes:
- `NONE` — no document management, loans activate immediately
- `TEMPLATE` — upload Word/PDF template with `{{PLACEHOLDER}}` tags for auto-generation
- `UPLOAD` — signed document uploaded per loan before activation

**Step 4 — Staff Groups:** Group list view with slide-in editor overlay. Three tabs: Identity, Feature Access, Field Visibility. One default group (Loan Officer) pre-loaded.

**Step 5 — Invite Staff:** Queue invitation emails with email, name, and group assignment.

The onboarding service persists progress at each step so the Owner can resume later. Backend endpoints: `/api/v1/onboarding/workspace`, `/agreement`, `/staff-groups`, `/invite`, `/complete`.

### 7.4 Staff Onboarding Flow

1. Owner invites staff via email with assigned group
2. Staff clicks unique, time-limited invitation link
3. Authenticates via email OTP
4. Accepts invite via `/api/v1/users/accept-invite`
5. Lands on calendar-centric Staff Dashboard

Staff cannot self-register — entry is only through Owner invitation.

---

## 8. Feature Requirements

### 8.1 Investor Profile Management

Full investor lifecycle management with the following fields:

- Surname, first name (auto-generated investor code)
- National ID or passport number
- Email, phone (with country code)
- Physical address
- Preferred currencies (multi-select: KES, UGX, TZS, USD, EUR, GBP)
- Preferred notification channels (multi-select: Email, SMS, WhatsApp)
- Tax identification number (optional)

**Next-of-Kin:** Full name, relationship, phone, email, physical address.

**KYC Documents:** Upload and manage documents of types: National ID, Passport, Proof of Address, Other. Supports upload, download, and delete via `/api/v1/documents/kyc/{investorId}`.

**Status management:** Batch status updates and batch delete operations. Status counts endpoint for list page filtering.

### 8.2 Investor Payment Methods

Each investor can have multiple payment methods stored and managed:

- **API:** `/api/v1/investors/{investorId}/payment-methods` — full CRUD
- **Supported types:** Bank Transfer, Mobile Money, Cash, Other
- **Mobile providers:** EcoCash, M-Pesa, Airtel Money, T-Kash, MTN Money
- Each method stores: type, provider, account details, whether it's the primary method

### 8.3 Investor Import & Export

- **Export:** Configurable sections (select which fields to include), generates downloadable file
- **Import:** Download template → fill in data → upload for bulk import
- **API:** `/api/v1/investors/io/export`, `/import`, `/import/template`, `/sections`

### 8.4 Loan Agreement Management

Full loan lifecycle with three interest calculation models:

- **Compounded Bullet** — interest compounds monthly; repaid at maturity
- **Non-Compound Monthly Interest** — simple monthly interest paid periodically
- **Non-Compound Bullet** — simple interest for full term; single payment at maturity

**Loan parameters:** Principal, proceeds, interest rate, disbursement date, maturity date, repayment periods, tenor (months/days), currency, asset class.

**Auto-calculated fields:** Effective rate, total interest, maturity amount, monthly repayment.

**Loan statuses:** `DRAFT`, `AWAITING_SIGNATURE`, `ACTIVE`, `MATURED`, `DEFAULTED`, `CLOSED`, `RESTRUCTURED`

**Operations:**
- Create, activate, confirm agreement, close, delete
- Update notes
- Preview calculator (`/api/v1/loans/preview`) for scenario modeling before creation
- Loan statement generation (`/api/v1/loans/{id}/statement`)
- Repayment schedule view per loan (`/api/v1/loans/{id}/repayments`)
- Status counts for list page filtering

### 8.5 Loan Agreement Document Workflow

Three operational modes set at workspace level:

| Mode | Description |
|---|---|
| `NONE` | Loans activate immediately, no document management |
| `TEMPLATE` | Upload Word/PDF template with `{{PLACEHOLDER}}` tags. System generates pre-filled drafts. Signed copy required before activation |
| `UPLOAD` | No template. Signed document uploaded per loan before activation |

**Template handling:**
- Upload via `/api/v1/tenants/me/agreement-template`
- Tag analysis: scans for `{{TAG_NAME}}` patterns, classifies as recognised/unrecognised
- 28 supported placeholder tags across 4 categories: Investor (7), Loan (16), Organisation (3), Date (2)
- Draft generation via `AgreementGenerationService` using Apache POI (DOCX) and PDFBox (PDF)

**Document management per loan:**
- Upload documents via `/api/v1/documents/loan/{loanId}`
- Download, list, and delete loan documents
- Document types: Agreement, Disbursement Proof, Correspondence, Amendment, Other

**Activation gate:** In TEMPLATE and UPLOAD modes, loans cannot be activated without a signed document — enforced at both UI and API level.

### 8.6 Repayment Schedule & Task Workflow

- Auto-generated upon loan activation based on interest model and loan terms
- Each entry: period number, due date, expected amount, status (`PENDING`, `PAID`, `PARTIAL`, `OVERDUE`, `WAIVED`), outstanding balance, actual paid, variance, payment date

### 8.7 Task Management System

A comprehensive task system that goes beyond simple repayment tracking:

**Task structure:**
- Parent/child hierarchy (`parentTaskId`) for breaking complex tasks into subtasks
- Categories: `DOCUMENT`, `REPAYMENT`, `CUSTOM`
- Priorities: `LOW`, `MEDIUM`, `HIGH`, `URGENT`
- Statuses: `OPEN`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`
- Assignment to individual staff (`assignedTo`) and/or group (`assignedGroupId`)
- Claiming mechanism (`claimedBy`, `claimedAt`) for group-assigned tasks

**Task features:**
- **Comments:** Thread-based comments on tasks (`/api/v1/tasks/{taskId}/comments`) — create, edit, delete
- **Attachments:** File uploads per task (`/api/v1/tasks/{taskId}/attachments`) — upload, download, delete
- **Reminders:** Configurable reminders per task (`/api/v1/tasks/{id}/reminders`) — create, delete
- **Status history:** Full audit trail of status changes via `TaskStatusHistory`
- **Activity feed:** Combined view of status changes, comments, and attachments (`/api/v1/tasks/{id}/activity`)

**Task operations:**
- CRUD, status transitions, reassignment, claiming, bulk reassign
- Export to file (`/api/v1/tasks/export`)
- Summary endpoint for dashboard metrics (`/api/v1/tasks/summary`)
- My tasks view (`/api/v1/tasks/my`)
- Subtask listing (`/api/v1/tasks/{id}/subtasks`)

**Leaf task concept:** Dashboard metrics and calendar events count only "leaf" tasks (tasks with no children), preventing parent/container tasks from inflating metrics.

### 8.8 Payment Processing

**Payment lifecycle:**
- Record payment against a repayment schedule entry or task
- Payment methods: Bank Transfer, Mobile Money, Cash, Other
- Each payment: amount, currency, exchange rate, payment date, reference number, method
- Status: `PENDING_VERIFICATION`, `VERIFIED`, `REJECTED`

**Operations:**
- Create, approve, reject (with reason)
- Upload proof of payment with file attachment
- Download proof
- View payments per loan (`/api/v1/payments/loan/{loanId}`)
- `PaymentEnrichmentService` enriches payment records with contextual data

### 8.9 Owner Dashboard & Analytics

**Analytics Page** (`/analytics`) — Permission-gated, accessible by Owner and Staff groups with `analytics` entity enabled:

**11 metric categories:**

1. **KPI Cards:** Overdue amount/count, due this month amount/count, total principal, active loan count, investor count, blended effective rate
2. **Cash Flow Forecast:** Banded forecast of upcoming repayment obligations with bullet maturity call-outs
3. **Maturing Soon:** Loans approaching maturity grouped by time bands
4. **Status Breakdown:** Loans by status with principal totals and percentages
5. **Interest Model Mix:** Distribution across the 3 interest models
6. **Overdue Severity:** Loans categorized by WARNING, DANGER, ESCALATE severity
7. **Investor Concentration:** Exposure per investor as percentage of portfolio
8. **Collection Rate:** Ratio of collected vs expected payments
9. **Total Interest Cost:** Total interest, accrued, and remaining
10. **Renewal Candidates:** Loans near maturity with good collection rates
11. **Portfolio Health Score:** Composite score (0-100) with 4 components: collection rate, overdue repayments, diversification, task completion. Label: Excellent/Good/Fair/Poor with specific concerns listed
12. **Portfolio Timing:** Weighted average days run, days to maturity, oldest/nearest dates

**Owner Dashboard** (`/dashboard/admin`) — Calendar-centric view:
- Calendar component (week/month/quarter views)
- Recent activity feed (tenant-wide audit events)
- Today's Focus panel (today's events summary with overdue alerts)

### 8.10 Staff Dashboard

Calendar-centric design replacing the previous list-based view:

**Metrics Bar (6 tiles):**
- Open tasks, In Progress, Overdue, Due Soon, Completed This Week, Claimable

**Layout:**
- Calendar (shared component, scoped to user's own + group tasks)
- Recent Activity Feed (user's audit events)
- Today's Focus panel (user-scoped)

The staff dashboard uses the dedicated `/api/v1/dashboard/staff` endpoint which returns permission-aware sections. Only entities enabled in the staff member's group are populated.

### 8.11 Calendar System

A shared calendar component used by both staff and owner dashboards, with data scoping as the only difference:

**Views:**
- **Week view:** 7-column grid (desktop) / vertical day list (mobile), event cards with type-based color coding
- **Month view:** 7×5 grid with colored dots, day click opens popover (desktop) or bottom sheet (mobile)
- **Quarter view:** 3 mini-month heatmap grids (GitHub contribution graph style), color intensity by event density

**Event types:**
- `TASK` — leaf tasks with due dates in range
- `REPAYMENT` — pending repayment schedule entries
- `MATURITY` — non-closed loans with maturity in range
- `OVERDUE_ALERT` — overdue repayments pinned to today with `alertAge` in days

**Data scoping:**
- **Owner:** All tenant events
- **Staff:** Own assigned tasks + group tasks (deduplicated), plus tenant-wide repayments and maturities

**Navigation:** View mode selector (1W, 1M, Q1-Q4), prev/next arrows, Today button. View and date synced to URL search params for bookmarkability.

**API:** `GET /api/v1/dashboard/calendar?start=...&end=...`

### 8.12 Exchange Rate Management

- Manual exchange rate entry with from/to currency pairs
- Rate history view with date filtering
- Latest rates endpoint for current values
- Plan-based limits on available currencies
- **API:** `/api/v1/exchange-rates` — list, create, latest, limits
- Supported currencies: USD, ZAR, GBP, EUR, ZWG

### 8.13 Notifications & Alerts

In-app notification system with:
- Paginated notification list (`/api/v1/notifications`)
- Unread count endpoint for header badge
- Mark individual as read, mark all as read
- Notification types: repayment reminders, overdue alerts, maturity warnings, payment received, task assigned, task overdue, system alerts
- Dedicated notifications page (`/notifications`) with full list view

### 8.14 Reports & Export

10 report types available, with format access gated by subscription plan:

| Report | Description |
|---|---|
| **Investor Statement** | Per-investor loan and repayment breakdown |
| **Portfolio Summary** | Active loans grouped by investor with exposure and on-time rates |
| **Repayment Schedule** | Upcoming repayments across all loans for a date range |
| **Collections** | Expected vs actual collections with shortfall analysis |
| **Overdue/Aging** | Overdue repayments bucketed by days overdue |
| **Loan Book** | Full loan portfolio snapshot with status breakdown |
| **Payment History** | All recorded payments with method and status |
| **Task Performance** | Task completion rates and resolution times |
| **Disbursements** | Loan activations with amounts and dates |
| **Audit Trail** | System activity log for compliance |

**Report generation:**
- `GET /api/v1/reports/types` — available reports and allowed formats
- `POST /api/v1/reports/generate` — generates report in requested format (CSV or PDF)
- Additional data endpoints: `/task-performance`, `/disbursements`, `/audit-trail`
- Permission-gated: Staff need `reports` entity with appropriate export action

### 8.15 Audit Trail

Immutable, append-only audit log recording all significant actions:

- All CRUD operations on investors, loans, repayments, tasks, payments
- Login, logout, approve, reject, export, upload, verify actions
- Each entry: timestamp, user ID, user email, user role, action type, entity type, entity ID, description, before/after state (JSONB)
- Paginated API with filtering by action type, entity type, user, and date range
- Permission-gated: accessible by Owner and Staff groups with `auditlogs` entity enabled

### 8.16 Communications Configuration

Workspace-level email and SMS configuration:

**Email (`/api/v1/comms/email`):**
- Configure custom SMTP settings for outbound emails
- Test email configuration
- Delete configuration (revert to system defaults)

**SMS (`/api/v1/comms/sms`):**
- Configure SMS provider credentials
- Test SMS configuration
- Delete configuration

### 8.17 Workspace Settings

**Settings page** (Owner only):
- Workspace details (name, country, timezone, currency, etc.)
- Agreement mode configuration with template upload
- Staff group management with 3-tab editor (Identity, Feature Access, Field Visibility)
- Staff member management (invite, disable, enable, delete, group assignment)
- Communications configuration
- Billing management

**Profile page** (all roles):
- View and update personal details
- 2FA setup/disable
- UI theme preference

---

## 9. Data Model

All tenant-scoped tables carry a `tenant_id` column. All tables include `created_at` and `updated_at` timestamps via `BaseEntity` or `TenantAwareBaseEntity`.

### Core Entities

| Entity | Table | Key Fields |
|---|---|---|
| **Tenant** | `tenants` | name, subscription_plan, preferred_currency, country, agreement_mode, template file fields |
| **User** | `users` | email, first_name, last_name, role (OWNER/STAFF/INVESTOR), phone, staff_group_id, ui_theme, totp fields |
| **StaffGroup** | `staff_groups` | name, description, colour, is_system, feature_access (JSONB), field_visibility (JSONB) |
| **StaffGroupMember** | `staff_group_members` | Links users to staff groups |
| **Investor** | `investors` | investor_code, surname, first_name, national_id, email, phone, preferred_currencies, preferred_channels, tax_id |
| **NextOfKin** | `next_of_kin` | investor_id, full_name, relationship, phone, email |
| **InvestorPaymentMethod** | `investor_payment_methods` | investor_id, type, provider, account details, is_primary |
| **KycDocument** | `kyc_documents` | investor_id, document_type, file_name, file_path, mime_type |
| **Loan** | `loans` | loan_code, investor_id, interest_model, currency, principal, interest_rate, effective_rate, disbursement/maturity dates, tenor, status, asset_class |
| **LoanDocument** | `loan_documents` | loan_id, document_type, file_name, file_path |
| **RepaymentSchedule** | `repayment_schedules` | loan_id, period_number, due_date, expected_amount, actual_paid, status, outstanding_balance |
| **Task** | `tasks` | title, description, parent_task_id, category, assigned_to, assigned_group_id, loan_id, due_date, priority, status, claimed_by |
| **TaskComment** | `task_comments` | task_id, user_id, content |
| **TaskAttachment** | `task_attachments` | task_id, file_name, file_path |
| **TaskReminder** | `task_reminders` | task_id, reminder configuration |
| **TaskStatusHistory** | `task_status_histories` | task_id, from_status, to_status, changed_by |
| **Payment** | `payments` | schedule_id, loan_id, amount_paid, currency, exchange_rate, payment_date, method, reference, status |
| **Notification** | `notifications` | user_id, type, channel, title, message, reference_type/id, is_read, delivery_status |
| **AuditLog** | `audit_logs` | user_id, user_email, action, entity_type, entity_id, description, before/after state |
| **ExchangeRate** | `exchange_rates` | from_currency, to_currency, rate, effective_date |
| **AgreementTemplate** | `agreement_templates` | tenant_id, template configuration |
| **BillingTransaction** | `billing_transactions` | tenant_id, billing records |
| **TenantEmailConfig** | `tenant_email_configs` | tenant_id, SMTP settings |
| **TenantSmsConfig** | `tenant_sms_configs` | tenant_id, SMS provider settings |
| **SubscriptionPlan** | `subscription_plans` | plan definitions and limits |

---

## 10. API Reference

All endpoints are under `/api/v1/` with JWT authentication required (except auth endpoints).

### Authentication (`/api/v1/auth`)
| Method | Path | Description |
|---|---|---|
| POST | `/otp/request` | Request OTP for email |
| POST | `/otp/verify` | Verify OTP and get tokens |
| POST | `/google` | Google OAuth sign-in |
| POST | `/refresh` | Refresh access token |
| POST | `/logout` | Invalidate refresh token |

### Users (`/api/v1/users`)
| Method | Path | Description |
|---|---|---|
| GET | `/me` | Current user profile |
| GET | `/me/permissions` | Current user's resolved permissions |
| PATCH | `/me` | Update profile |
| GET | `/` | List users in tenant |
| GET | `/{id}` | Get user by ID |
| POST | `/invite` | Invite staff member |
| POST | `/accept-invite` | Accept invitation |
| PATCH | `/remove-from-group` | Remove user from group |
| PATCH | `/{id}/disable` | Disable user |
| PATCH | `/{id}/enable` | Enable user |
| DELETE | `/{id}` | Delete user |
| POST | `/2fa/setup` | Setup TOTP 2FA |
| POST | `/2fa/verify` | Verify TOTP code |
| POST | `/2fa/disable` | Disable 2FA |

### Investors (`/api/v1/investors`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List investors (paginated, filterable) |
| GET | `/status-counts` | Count by status |
| GET | `/{id}` | Get investor detail |
| POST | `/` | Create investor |
| PUT | `/{id}` | Update investor |
| PATCH | `/batch/status` | Batch status update |
| DELETE | `/{id}` | Delete investor |
| DELETE | `/batch` | Batch delete |
| GET | `/{id}/next-of-kin` | Get next-of-kin |
| PUT | `/{id}/next-of-kin` | Update next-of-kin |

### Investor Payment Methods (`/api/v1/investors/{investorId}/payment-methods`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List payment methods |
| GET | `/{id}` | Get payment method |
| POST | `/` | Create payment method |
| PUT | `/{id}` | Update payment method |
| DELETE | `/{id}` | Delete payment method |

### Investor Import/Export (`/api/v1/investors/io`)
| Method | Path | Description |
|---|---|---|
| GET | `/sections` | Available export sections |
| POST | `/export` | Export investors |
| GET | `/import/template` | Download import template |
| POST | `/import` | Import investors |

### Loans (`/api/v1/loans`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List loans (paginated, filterable) |
| GET | `/status-counts` | Count by status |
| GET | `/{id}` | Get loan detail |
| POST | `/` | Create loan |
| PATCH | `/{id}/activate` | Activate loan |
| PATCH | `/{id}/confirm-agreement` | Confirm agreement |
| PATCH | `/{id}/notes` | Update notes |
| PATCH | `/{id}/close` | Close loan |
| DELETE | `/{id}` | Delete loan |
| POST | `/preview` | Preview calculator |
| GET | `/{id}/statement` | Generate statement |
| GET | `/{id}/repayments` | Get repayment schedule |

### Documents (`/api/v1/documents`)
| Method | Path | Description |
|---|---|---|
| POST | `/kyc/{investorId}` | Upload KYC document |
| GET | `/kyc/{investorId}` | List KYC documents |
| GET | `/kyc/{investorId}/{documentId}/download` | Download KYC document |
| DELETE | `/kyc/{documentId}` | Delete KYC document |
| POST | `/loan/{loanId}` | Upload loan document |
| GET | `/loan/{loanId}` | List loan documents |
| GET | `/loan/{loanId}/{documentId}/download` | Download loan document |
| DELETE | `/loan/{documentId}` | Delete loan document |

### Tasks (`/api/v1/tasks`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List tasks (paginated, filterable) |
| GET | `/my` | My assigned tasks |
| GET | `/summary` | Task metrics summary |
| GET | `/{id}` | Get task detail |
| GET | `/{id}/subtasks` | Get subtasks |
| GET | `/{id}/history` | Status change history |
| GET | `/{id}/activity` | Combined activity feed |
| POST | `/` | Create task |
| PUT | `/{id}` | Update task |
| PATCH | `/{id}/status` | Change status |
| PATCH | `/{id}/reassign` | Reassign task |
| PATCH | `/{id}/claim` | Claim group task |
| PATCH | `/bulk-reassign` | Bulk reassign tasks |
| GET | `/export` | Export tasks |
| GET | `/{id}/reminders` | List reminders |
| POST | `/{id}/reminders` | Create reminder |
| DELETE | `/{id}/reminders/{reminderId}` | Delete reminder |
| DELETE | `/{id}` | Delete task |

### Task Comments (`/api/v1/tasks/{taskId}/comments`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List comments |
| POST | `/` | Add comment |
| PUT | `/{commentId}` | Edit comment |
| DELETE | `/{commentId}` | Delete comment |

### Task Attachments (`/api/v1/tasks/{taskId}/attachments`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List attachments |
| POST | `/` | Upload attachment |
| GET | `/{attachmentId}/download` | Download attachment |
| DELETE | `/{attachmentId}` | Delete attachment |

### Payments (`/api/v1/payments`)
| Method | Path | Description |
|---|---|---|
| GET | `/` | List payments (paginated) |
| GET | `/{id}` | Get payment detail |
| GET | `/loan/{loanId}` | Payments for loan |
| POST | `/` | Record payment |
| PATCH | `/{id}/approve` | Approve payment |
| PATCH | `/{id}/reject` | Reject payment |
| POST | `/upload-proof` | Upload proof of payment |
| GET | `/{id}/proof/download` | Download proof |

### Dashboard (`/api/v1/dashboard`)
| Method | Path | Description |
|---|---|---|
| GET | `/admin` | Portfolio analytics (Owner + permitted Staff) |
| GET | `/staff` | Staff dashboard metrics |
| GET | `/loan-officer` | Loan officer summary |
| GET | `/calendar?start=&end=` | Calendar events |

### Reports (`/api/v1/reports`)
| Method | Path | Description |
|---|---|---|
| GET | `/types` | Available report types and formats |
| POST | `/generate` | Generate report (CSV/PDF) |
| GET | `/task-performance` | Task performance data |
| GET | `/disbursements` | Disbursement data |
| GET | `/audit-trail` | Audit trail data |

### Other Endpoints
| Resource | Base Path | Operations |
|---|---|---|
| Audit Logs | `/api/v1/audit-logs` | List (paginated, filterable) |
| Staff Groups | `/api/v1/staff-groups` | CRUD |
| Tenants | `/api/v1/tenants` | Signup, get/update workspace, agreement template, usage stats |
| Onboarding | `/api/v1/onboarding` | Workspace, agreement, staff groups, invite, template analyze/upload, complete |
| Notifications | `/api/v1/notifications` | List, unread count, mark read, mark all read |
| Exchange Rates | `/api/v1/exchange-rates` | List, create, latest, limits |
| Comms Config | `/api/v1/comms` | Email (get/set/test/delete), SMS (get/set/test/delete) |
| Billing | `/api/v1/billing` | Plans, checkout, webhook, transactions |
| Permissions | `/api/v1/permissions` | Permission metadata |

---

## 11. Non-Functional Requirements

### 11.1 Technology Stack

| Layer | Technology |
|---|---|
| Backend | Kotlin 1.9+ / Spring Boot 3.4 / PostgreSQL 16 / Gradle (Kotlin DSL) |
| Frontend | React 18 / TypeScript / Vite / Tailwind CSS v4 / shadcn/ui |
| State Management | TanStack Query (server state) / Zustand (client state) |
| Validation | Zod (frontend) / Jakarta Validation (backend) |
| Authentication | Spring Security + JWT / OTP / Google OAuth / TOTP 2FA |
| Document Processing | Apache POI (DOCX) + Apache PDFBox (PDF) |
| Database Migrations | Flyway |
| Icons | Lucide React |
| Routing | React Router v6 with lazy loading |

### 11.2 Security

- All traffic over HTTPS / TLS
- Passwordless authentication (OTP + OAuth) with optional TOTP 2FA
- JWT with refresh token rotation
- RBAC enforced at API (`@PreAuthorize`) and UI (`ProtectedRoute`, `OwnerRoute`, `PermissionRoute`) layers
- Multi-tenant data isolation via `TenantAwareBaseEntity`
- AES-256 encryption at rest for sensitive fields via `EncryptionConverter`
- Tenant-scoped file storage paths
- `ResponseShaper` prevents field-level data leakage to unauthorized staff

### 11.3 Frontend Architecture

- Functional components only
- Lazy-loaded pages with `React.lazy()` and `Suspense`
- Centralized query keys in `query-keys.ts` for cache management
- URL-synced state via `useSearchParams` for bookmarkable views
- Dark/light mode support across all components
- Mobile-responsive design with Tailwind breakpoints
- React portals for dropdown menus to escape overflow containers
- Lucide React icons throughout (no emoji/text icons)

### 11.4 Responsive Design

- Owner dashboard optimized for desktop but functional on tablet/mobile
- Staff dashboard mobile-first with calendar views adapting:
  - Week: vertical day list on mobile
  - Month: touch-friendly cells (≥44px), dots only on mobile
  - Quarter: stacked single-column on mobile
  - Day popovers become bottom sheets on mobile

---

## 12. Landing Page

11-section marketing page:

1. **Navigation** — Logo, center links (Features, How it Works, Pricing), Sign In / Try Free CTAs
2. **Hero** — "Manage Investor Loans Without Spreadsheets" headline with CTA buttons
3. **Problem** — 4 pain points with Lucide icons (ClipboardList, Clock, Users, Lock)
4. **Solution** — 6 pillars with icons (Landmark, FileText, Zap, BarChart3, ShieldCheck, Globe)
5. **How It Works** — 3-step flow
6. **Feature Highlights** — 8 features with Lucide icons
7. **Product Screenshots** — UI showcase
8. **Pricing** — 3-tier plan comparison
9. **Trust & Security** — 3 trust signals with icons (Lock, ShieldCheck, ClipboardList)
10. **FAQ** — Accordion-style questions
11. **Authentication** — Google OAuth + Email OTP sign-in at `#auth-section`

Footer with product, support, and legal links.

---

## 13. Legal Pages

- **Terms of Service** (`/terms`) — rendered from markdown
- **Privacy Policy** (`/privacy-policy`) — rendered from markdown

---

## 14. Glossary

| Term | Definition |
|---|---|
| **Agreement Mode** | Workspace-level setting (`NONE`, `TEMPLATE`, `UPLOAD`) controlling loan document handling |
| **Activation Gate** | Enforcement rule preventing loan activation without signed document in TEMPLATE/UPLOAD modes |
| **Calendar Event** | An item (task, repayment, maturity, or overdue alert) rendered on the dashboard calendar |
| **Compounded Bullet** | Loan where interest compounds monthly; full amount repaid at maturity |
| **Disbursement** | Transfer of loan proceeds from investor to borrowing organization |
| **Entity** | A permission-scoped domain object (investors, loans, repayments, payments, tasks, analytics, reports, auditlogs) |
| **Field Preset Tier** | Named visibility level per entity (none/reference/basic/standard/full) controlling which fields staff can see |
| **Health Score** | Composite 0-100 portfolio health metric combining collection rate, overdue repayments, diversification, and task completion |
| **KYC** | Know Your Customer — investor identity verification via document upload |
| **Leaf Task** | A task with no child tasks — only leaf tasks count in dashboard metrics and calendar |
| **Next-of-Kin** | Investor's designated contact/beneficiary |
| **Non-Compound Bullet** | Loan with simple interest for full term; single repayment at maturity |
| **Non-Compound Monthly Interest** | Loan with simple interest paid monthly; principal at maturity |
| **Owner** | The subscribing user who created the tenant workspace |
| **PermissionRegistry** | Backend singleton defining all entities, actions, fields, and tiers — validated at startup |
| **PermissionRoute** | Frontend route guard checking entity-level access for staff users |
| **Placeholder Tag** | Token in agreement template (e.g. `{{INVESTOR_FULL_NAME}}`) replaced with data during generation |
| **ResponseShaper** | Backend service applying field-level visibility at DTO serialization |
| **Staff Group** | Named collection of permissions assigned to staff members |
| **Tenant** | Isolated workspace belonging to one Owner |
| **Tenor** | Total duration of a loan agreement in months/days |
| **TOTP** | Time-based One-Time Password for two-factor authentication |
