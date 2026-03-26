# RepayIntel - Intelligent Repayment Management Platform

RepayIntel is an intelligent repayment management platform designed to help individuals and businesses track, manage, and optimize their loan obligations in one unified system. It supports multiple tenants (lending organizations), each with their own isolated data, users, investors, and loan portfolios.

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        Frontend (SPA)                        │
│          React 18 · TypeScript · Vite · Tailwind CSS v4      │
│      TanStack Query · Zustand · React Hook Form + Zod        │
│                    http://localhost:5173                      │
└──────────────────────┬──────────────────┬────────────────────┘
                       │ REST API (JSON)  │ WebSocket (STOMP)
┌──────────────────────▼──────────────────▼────────────────────┐
│                     Backend (API Server)                      │
│      Kotlin 1.9 · Spring Boot 3.4.3 · Spring Security        │
│   JWT Auth · JPA/Hibernate · Flyway · WebSocket (STOMP)      │
│                    http://localhost:8080                      │
└──────────────────────┬───────────────────────────────────────┘
                       │ JDBC
┌──────────────────────▼───────────────────────────────────────┐
│                    PostgreSQL 16                              │
│              Shared DB · tenant_id isolation                  │
│                    localhost:5432                             │
└──────────────────────────────────────────────────────────────┘
```

## Features

### Core Platform
- **Multi-tenancy** — Shared database with `tenant_id` row-level isolation, enforced by Hibernate interceptor
- **Subscription plans** — STARTER (5 investors, 10 loans, 2 users), PROFESSIONAL (25/unlimited/5), ENTERPRISE (unlimited)
- **Role-based access** — OWNER, ADMIN, LOAN_OFFICER, FINANCE, INVESTOR
- **JWT authentication** — Stateless tokens with tenant-aware claims
- **Two-factor authentication (2FA)** — TOTP-based via Google Authenticator or any TOTP app
- **Password reset** — Email-based password reset with time-limited tokens
- **Audit trail** — Immutable append-only audit log for all operations
- **Data encryption** — AES-256-GCM encryption for sensitive fields (bank account numbers)

### Investor Management
- **Investor onboarding** — Full profiles with KYC document upload and next-of-kin
- **KYC documents** — Upload, download, delete (JPEG, PNG, PDF, DOC/DOCX, up to 10MB)
- **Investor import/export** — CSV and XLSX bulk import/export

### Loan Management
- **Loan lifecycle** — DRAFT → ACTIVE → COMPLETED / DEFAULTED / SETTLED
- **Interest models** — Compounded Bullet, Non-Compound Monthly, Non-Compound Bullet
- **Repayment scheduling** — Auto-generated schedules with payment tracking
- **Loan documents** — Upload agreements, disbursement proofs, correspondence, amendments
- **Loan export** — Export loan portfolio as CSV via the reports system

### Payment Workflow
- **Payment recording** — Loan officers record payments (PENDING_APPROVAL)
- **Approval workflow** — Finance/Admin approve or reject payments with reasons
- **Repayment reconciliation** — Auto-updates repayment schedule status (PAID/PARTIAL) on approval
- **Finance dashboard** — Aggregated monthly metrics, pending/approved/rejected counts

### Notifications
- **In-app notifications** — Bell icon dropdown with unread badge
- **Email notifications** — HTML email templates for reminders, alerts, invites, password resets
- **Real-time WebSocket** — STOMP over SockJS for instant push notifications
- **Scheduled reminders** — Repayment reminders (3 days before due), overdue alerts
- **Polling fallback** — 2-minute polling as backup when WebSocket is unavailable

### Task Management
- **Task CRUD** — Create, edit, assign, complete, cancel tasks
- **Task claiming** — Group-assigned tasks can be claimed by any group member
- **Auto-task creation** — Repayment tasks auto-created when loans are activated (if group assigned)
- **Task summary** — Dashboard cards showing open, in-progress, completed, overdue, and personal counts

### Owner Onboarding Wizard
- **5-step guided setup** — Welcome → Workspace → Agreement Template → Staff Groups → Invite Staff → Complete
- **Workspace configuration** — Organisation name, country, timezone, currency, notification channel, date/number format
- **Agreement template builder** — Three modes (Builder + Full Workflow, Builder + Track Only, External + Track Only) with live document preview, drag-to-reorder clauses, and page config
- **Staff groups (entity-based)** — 7 entities (Investors, Loans, Repayments, Payments, Tasks, Reports, Audit Logs) with action-level permissions, field visibility tiers (None/Reference/Basic/Standard/Full), group identity with colour
- **Staff invitations** — Add team members with email, name, and permission group; sends invite emails with secure sign-in link
- **Onboarding gate** — OWNER users are redirected to `/onboarding` until all required steps are completed; enforced via `onboardingCompleted` flag on the tenant
- **Progress persistence** — Each step saves to the backend via API; client state persisted in localStorage via Zustand

### Staff Groups
- **Group management** — Create groups of loan officers, finance, auditors
- **Member management** — Add/remove users from groups
- **Loan group assignment** — Assign loans to a staff group
- **Group-based reminders** — All group members notified of upcoming repayment tasks
- **Task claiming workflow** — Any group member can claim and process group-assigned tasks

### Multi-Currency & Reporting
- **Exchange rates** — Track currency exchange rates with plan-gated currency limits
- **Report generation** — Loan portfolio, repayment summary, payment history, investor summary
- **Plan-gated formats** — CSV (all), XLSX (Professional+), PDF (Enterprise)

### Settings
- **Tenant settings** — Organization details, appearance (light/dark/system)
- **Plan usage** — Visual resource usage bars with upgrade prompts
- **2FA management** — Enable/disable with QR code setup flow

---

## Tech Stack

### Backend
| Technology | Version | Purpose |
|---|---|---|
| Kotlin | 1.9.25 | Language |
| Spring Boot | 3.4.3 | Framework |
| Spring Security | 6.x | Authentication & authorization |
| Spring WebSocket | 6.x | Real-time notifications (STOMP) |
| Spring Data JPA | 3.x | Data access |
| Spring Mail | 3.x | Email delivery |
| PostgreSQL | 16 | Database |
| Flyway | 10.x | Database migrations (20 migrations) |
| JJWT | 0.12.6 | JWT token handling |
| TOTP | 1.7.1 | Two-factor authentication |
| Apache POI | 5.3.0 | XLSX report generation |
| OpenCSV | 5.9 | CSV import/export |
| springdoc-openapi | 2.8.4 | Swagger/OpenAPI documentation |
| Gradle Kotlin DSL | 8.12 | Build tool |
| Java | 17 | Runtime |

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 18 | UI framework |
| TypeScript | 5.9 | Language |
| Vite | 7.3 | Bundler & dev server |
| Tailwind CSS | 4.x | Styling |
| TanStack Query | 5.x | Server state management |
| Zustand | 5.x | Client state management |
| React Hook Form + Zod | 7.x / 4.x | Forms & validation |
| React Router | 7.x | Routing |
| Axios | 1.x | HTTP client |
| @stomp/stompjs | latest | WebSocket STOMP client |
| sockjs-client | latest | WebSocket SockJS fallback |
| Recharts | 3.x | Charts |
| Sonner | 2.x | Toast notifications |
| Lucide React | latest | Icons |

---

## Project Structure

```
credilink/
├── backend/
│   └── src/main/kotlin/com/credilink/
│       ├── config/          # Security, CORS, WebSocket, OpenAPI, Hibernate
│       ├── controller/      # REST controllers (13)
│       ├── dto/             # Request/response DTOs
│       ├── entity/          # JPA entities (19)
│       ├── enums/           # Enumerations (17+)
│       ├── exception/       # Custom exceptions & global handler
│       ├── mapper/          # Entity → DTO mappers
│       ├── repository/      # Spring Data repositories (16)
│       ├── scheduler/       # Cron jobs (repayment reminders, overdue alerts)
│       ├── security/        # JWT filter, TOTP service, encryption converter
│       ├── service/         # Business logic (15 services)
│       └── tenant/          # Multi-tenancy (TenantContext, TenantFilter, PlanEnforcement)
├── frontend/
│   └── src/
│       ├── api/             # Axios client & API modules (10)
│       ├── components/      # Reusable UI components
│       │   ├── common/      # StatusBadge, SearchInput, FileUpload, etc.
│       │   ├── documents/   # DocumentUploadSection
│       │   ├── investors/   # KycDocumentList
│       │   ├── layout/      # AppLayout, Sidebar, Header
│       │   └── notifications/ # NotificationDropdown
│       ├── hooks/           # Custom React hooks (15+)
│       ├── lib/             # Utilities, constants, query keys
│       ├── pages/           # Page components (20+)
│       ├── routes/          # Route definitions + ProtectedRoute
│       ├── schemas/         # Zod validation schemas
│       ├── stores/          # Zustand stores (auth, tenant, notification, ui)
│       └── types/           # TypeScript type definitions (10+)
├── docs/                    # Documentation
└── docker-compose.yml       # Full-stack Docker setup
```

---

## API Endpoints

All endpoints are prefixed with `/api/v1/`.

| Controller | Key Endpoints | Auth |
|---|---|---|
| **Auth** | `POST /auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` | Public |
| **Tenants** | `POST /tenants/signup` (public), `GET /tenants/me`, `PUT /tenants/me`, `GET /tenants/me/usage` | Mixed |
| **Users** | CRUD, `POST /users/invite`, `POST /users/accept-invite` (public), `/users/2fa/setup`, `/users/2fa/verify`, `/users/2fa/disable` | Mixed |
| **Investors** | CRUD, search, import/export (CSV/XLSX) | Protected |
| **Loans** | CRUD, `PATCH /{id}/activate`, `GET /{id}/repayments` | Protected |
| **Payments** | CRUD, `PATCH /{id}/approve`, `PATCH /{id}/reject`, `GET /dashboard` | Protected |
| **Tasks** | CRUD, `PATCH /{id}/status`, `PATCH /{id}/claim`, `GET /summary`, `GET /my` | Protected |
| **Notifications** | `GET /`, `GET /unread-count`, `PATCH /{id}/read`, `PATCH /read-all` | Protected |
| **Documents** | Upload/download/delete for KYC (`/documents/kyc/...`) and loan (`/documents/loan/...`) docs | Protected |
| **Exchange Rates** | CRUD, `GET /latest`, `GET /limits` | Protected |
| **Reports** | `GET /types`, `POST /generate` (returns file download) | Protected |
| **Staff Groups** | CRUD at `/staff-groups` | Protected (Owner/Admin) |
| **Onboarding** | `POST /onboarding/workspace`, `/agreement`, `/staff-groups`, `/invite`, `/complete` | Protected (Owner) |
| **Dashboard** | `GET /dashboard/admin`, `/dashboard/loan-officer` | Protected |
| **Audit Logs** | `GET /audit-logs` | Protected (Owner/Admin) |
| **WebSocket** | `ws://localhost:8080/ws` (STOMP over SockJS) | JWT in STOMP headers |

---

## Frontend Routes

| Path | Page | Access |
|---|---|---|
| `/login` | Login (with 2FA support) | Public |
| `/signup` | Tenant Signup | Public |
| `/invite/:token` | Accept Invitation | Public |
| `/forgot-password` | Forgot Password | Public |
| `/reset-password?token=...` | Reset Password | Public |
| `/onboarding` | Owner Onboarding Wizard (6 steps) | Protected (Owner) |
| `/dashboard` | Admin Dashboard | Protected |
| `/dashboard/loan-officer` | Loan Officer Dashboard | Protected |
| `/dashboard/finance` | Finance Dashboard | Protected |
| `/investors` | Investor List | Protected |
| `/investors/new` | Investor Onboarding | Protected |
| `/investors/:id` | Investor Detail | Protected |
| `/loans` | Loan List (with export) | Protected |
| `/loans/new` | Create Loan | Protected |
| `/loans/:id` | Loan Detail | Protected |
| `/payments` | Payment List | Protected |
| `/tasks` | Task List (with claim) | Protected |
| `/notifications` | Notification List | Protected |
| `/staff-groups` | Staff Groups | Protected (Owner/Admin) |
| `/exchange-rates` | Exchange Rates | Protected |
| `/reports` | Reports | Protected |
| `/settings` | Settings (General, Account, 2FA, Billing, Plan Usage, Privacy) | Protected |
| `/audit-logs` | Audit Log | Protected (Owner/Admin) |

---

## Running Locally

### Prerequisites

- **Java 17+** (for the backend)
- **Node.js 18+** and **pnpm** (for the frontend)
- **Docker** (for PostgreSQL, or a local PostgreSQL 16 instance)

### Option A: Docker PostgreSQL + Local Backend/Frontend (Recommended)

#### 1. Start PostgreSQL

```bash
docker compose up db -d
```

This starts PostgreSQL 16 on `localhost:5432` with database `repayintel`, user `repayintel`, password `repayintel`.

#### 2. Start the Backend

```bash
cd backend
./gradlew bootRun
```

The backend starts on **http://localhost:8080** with the `dev` profile. Flyway runs all 17 migrations automatically.

#### 3. Start the Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

The frontend starts on **http://localhost:5173**.

### Option B: Full Docker Compose

```bash
docker compose up --build
```

- Frontend: http://localhost:3000
- Backend: http://localhost:8080
- PostgreSQL: localhost:5432

---

## Swagger / API Documentation

Once the backend is running:

- **Swagger UI:** http://localhost:8080/swagger-ui/index.html
- **OpenAPI JSON:** http://localhost:8080/api-docs

To authenticate in Swagger:
1. Call `POST /api/v1/auth/login` or `POST /api/v1/tenants/signup` to get a JWT token
2. Click the **Authorize** button (lock icon) at the top
3. Enter your JWT token (without the "Bearer " prefix)

---

## Testing Features

### Quick Start: Create a Tenant and Log In

```bash
# 1. Sign up a new organization
curl -X POST http://localhost:8080/api/v1/tenants/signup \
  -H "Content-Type: application/json" \
  -d '{
    "tenantName": "Acme Lending",
    "firstName": "Jane",
    "lastName": "Doe",
    "email": "jane@acme.com",
    "password": "Password123!"
  }'
```

Save the `accessToken` from the response. Then log in at http://localhost:5173/login.

### Testing Auth & Security

| Feature | How to Test |
|---|---|
| **Login** | `POST /auth/login` with email + password, or use the login page |
| **2FA Setup** | Settings → Account tab → Enable 2FA → scan QR code → enter TOTP code |
| **2FA Login** | After enabling 2FA, next login will prompt for a 6-digit code |
| **2FA Disable** | Settings → Account tab → Disable 2FA → enter current TOTP code |
| **Forgot Password** | Login page → "Forgot your password?" → enter email (requires SMTP config) |
| **Reset Password** | Click the link in the reset email → set new password |
| **Invite User** | `POST /users/invite` with email, name, role → invitee gets email with accept link |
| **Accept Invite** | Open `/invite/<token>` → set password → account activated |

### Testing Owner Onboarding

After signing up a new tenant, the OWNER is redirected to `/onboarding`. The wizard must be completed before accessing the main app.

| Step | What to Test | Backend Verification |
|---|---|---|
| **0 — Welcome** | Click "Get Started" → advances to Step 1 | No API call |
| **1 — Workspace** | Fill org name, country, timezone, currency, notification channel, date/number format → Save & Continue | `SELECT name, country, timezone, preferred_currency, notification_channel, date_format, number_format FROM tenants` |
| **2 — Agreement** | Pick agreement mode → configure template (or choose External) → Save & Continue | `SELECT agreement_mode, allow_external_upload FROM tenants` and `SELECT * FROM agreement_templates` |
| **3 — Staff Groups** | Configure groups with entity-based permissions and field visibility → Save & Continue (or Skip) | `SELECT name, colour, is_system, feature_access, field_visibility FROM staff_groups` |
| **4 — Invite Staff** | Add invitees with email, name, group → Send Invites & Finish (or Skip) | `SELECT email, first_name, last_name, role, invite_token, staff_group_id FROM users WHERE role = 'STAFF'` |
| **5 — Complete** | Checklist appears. "Onboard your first investor" should navigate to `/investors/new` | `SELECT onboarding_completed FROM tenants` should be `true` |

**Edge cases:**
- **Saving indicator** — buttons show "Saving..." and are disabled during API calls
- **Error handling** — stop the backend mid-wizard → red error banner appears, dismissible with ×
- **Onboarding gate** — after completion, refresh the page → should stay on app routes, not redirect to `/onboarding`
- **Skip steps 3 & 4** — skipping still completes onboarding (Step 4 skip calls `/complete`)
- **Duplicate invites** — adding same email twice is skipped (backend logs warning)
- **Refresh mid-wizard** — Zustand persists to localStorage, so state survives page reload
- **Dark mode** — toggle theme during onboarding; checklist card and error banner should adapt

```bash
# Verify onboarding API endpoints directly (replace <token> with your JWT)

# Step 1: Save workspace
curl -X POST http://localhost:8080/api/v1/onboarding/workspace \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "organisationName": "Acme Lending",
    "country": "Zimbabwe",
    "timezone": "Africa/Harare",
    "currency": "USD",
    "notificationChannel": "email",
    "dateFormat": "DD/MM/YYYY",
    "numberFormat": "1,234.56 (comma thousands)"
  }'

# Step 2: Save agreement
curl -X POST http://localhost:8080/api/v1/onboarding/agreement \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "agreementMode": "BUILDER_FULL",
    "allowExternalUpload": false,
    "tagline": "Private Investment & Lending",
    "jurisdiction": "Zimbabwe",
    "clauses": [{"id": "purpose", "order": 0, "title": "Purpose of Loan", "body": "The Investor agrees..."}],
    "pageConfig": {"paperSize": "a4", "marginTop": 20, "marginBottom": 20, "marginLeft": 25, "marginRight": 25, "fontScale": 100}
  }'

# Step 3: Save staff groups
curl -X POST http://localhost:8080/api/v1/onboarding/staff-groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "groups": [{
      "name": "Loan Officer",
      "description": "Manages loans",
      "colour": "#1d4ed8",
      "isSystem": true,
      "featureAccess": {"Loans": {"enabled": true, "actions": ["view", "create", "edit"]}},
      "fieldVisibility": {"Investors": "Standard", "Loans": "Full"}
    }]
  }'

# Step 4: Send invitations
curl -X POST http://localhost:8080/api/v1/onboarding/invite \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "invitees": [{"email": "lisa@acme.com", "fullName": "Lisa Karimi", "group": "Loan Officer"}]
  }'

# Step 5: Complete onboarding
curl -X POST http://localhost:8080/api/v1/onboarding/complete \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>"
```

### Testing Investor Management

```bash
# Create an investor
curl -X POST http://localhost:8080/api/v1/investors \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "firstName": "John",
    "surname": "Smith",
    "email": "john@example.com",
    "phone": "+254712345678",
    "nationalId": "12345678",
    "preferredCurrencies": "USD",
    "preferredChannels": "EMAIL"
  }'
```

| Feature | How to Test |
|---|---|
| **Onboarding** | Investors → New Investor → fill form with next-of-kin |
| **KYC Upload** | On investor detail page, use the document upload section |
| **KYC Download** | Click download icon on uploaded documents |
| **Bulk Import** | Use CSV/XLSX import on investor list page |

### Testing Loan Management

| Feature | How to Test |
|---|---|
| **Create Loan** | Loans → Create Loan → select investor, set terms, choose interest model |
| **Activate Loan** | On loan detail page, click "Activate" → generates repayment schedule |
| **Auto Tasks** | Assign a group to the loan before activating — repayment tasks auto-create |
| **Export Loans** | Select loans → click "Export CSV" in bulk actions bar |
| **Loan Documents** | On loan detail page, upload agreements/disbursement proofs |

### Testing Payment Workflow

| Feature | How to Test |
|---|---|
| **Record Payment** | Payments → Record Payment → select loan, enter amount, method |
| **Approve Payment** | As FINANCE/ADMIN, click approve on pending payments |
| **Reject Payment** | Click reject → enter rejection reason |
| **Finance Dashboard** | Navigate to `/dashboard/finance` — see metrics and recent payments |

### Testing Tasks & Staff Groups

```bash
# Create a staff group
curl -X POST http://localhost:8080/api/v1/staff-groups \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "name": "Loan Officers - Nairobi",
    "description": "Nairobi branch loan officers",
    "memberIds": ["<user-id-1>", "<user-id-2>"]
  }'
```

| Feature | How to Test |
|---|---|
| **Create Group** | Staff Groups page → Create → add name, description, select members |
| **Create Task** | Tasks → Create Task → assign to user, set priority and due date |
| **Claim Task** | As a group member, click "Claim" on a group-assigned task |
| **Task Status** | Use Start / Complete / Cancel actions in the row menu |
| **Task Summary** | Check the summary cards at the top of the Tasks page |

### Testing Notifications

| Feature | How to Test |
|---|---|
| **In-app** | Create a task assigned to another user → they see bell badge update |
| **WebSocket** | Open browser DevTools → Network → WS → verify STOMP connection |
| **Email** | Configure SMTP in application.yml, then trigger notifications |
| **Polling Fallback** | Disconnect WebSocket → notifications still refresh every 2 min |

### Testing Multi-Currency & Reports

| Feature | How to Test |
|---|---|
| **Exchange Rates** | Exchange Rates page → add a rate (e.g., USD → ZAR) |
| **Currency Limits** | STARTER: 1 currency, PROFESSIONAL: 3, ENTERPRISE: unlimited |
| **Generate Report** | Reports page → select type (Loan Portfolio, etc.) → choose format → download |
| **Format Gating** | STARTER: CSV only, PROFESSIONAL: CSV + XLSX, ENTERPRISE: CSV + XLSX + PDF |

### Testing Plan Enforcement

On the STARTER plan, try exceeding these limits:
- **5 investors** — Creating a 6th should fail
- **10 loans** — Creating an 11th should fail
- **2 users** — Inviting a 3rd should fail
- **1 currency** — Adding a second exchange rate currency should fail

### Testing Document Upload/Download

```bash
# Upload a KYC document
curl -X POST http://localhost:8080/api/v1/documents/kyc/<investor-id> \
  -H "Authorization: Bearer <token>" \
  -F "file=@/path/to/document.pdf" \
  -F "documentType=NATIONAL_ID"

# List KYC documents
curl http://localhost:8080/api/v1/documents/kyc/<investor-id> \
  -H "Authorization: Bearer <token>"

# Download a document
curl -O http://localhost:8080/api/v1/documents/kyc/<investor-id>/<document-id>/download \
  -H "Authorization: Bearer <token>"

# Upload a loan document
curl -X POST http://localhost:8080/api/v1/documents/loan/<loan-id> \
  -H "Authorization: Bearer <token>" \
  -F "file=@/path/to/agreement.pdf" \
  -F "documentType=AGREEMENT"
```

Allowed file types: JPEG, PNG, GIF, PDF, DOC, DOCX (max 10MB).

---

## Running Tests

### Backend Tests

```bash
cd backend
./gradlew test
```

Tests include:
- `InterestCalculatorTest` — Interest calculation for all models
- `AuthServiceTest` — Authentication logic
- `TenantServiceTest` — Tenant operations
- `PlanEnforcementTest` — Subscription plan limits
- `LoanServiceTest` — Loan operations
- `AuthControllerTest` — Controller integration tests
- `TenantControllerTest` — Controller integration tests

### Frontend Tests

```bash
cd frontend
pnpm test          # Watch mode
pnpm run test:run  # Single run
```

Tests include:
- `auth.store.test.ts` — Auth state management
- `LoginPage.test.tsx` — Login page rendering and interactions

### Type Checking

```bash
# Backend
cd backend && ./gradlew compileKotlin

# Frontend
cd frontend && pnpm tsc --noEmit
```

---

## Database Schema

Flyway manages 20 migrations:

| Migration | Description |
|---|---|
| V1 | Tenants and subscription plans tables |
| V2 | Users table with tenant isolation |
| V3 | Investors, next-of-kin, KYC documents |
| V4 | Loans table |
| V5 | Repayment schedules |
| V6 | Payments |
| V7 | Notifications |
| V8 | Audit logs (immutable) |
| V9 | Tasks |
| V10 | Exchange rates |
| V11 | Loan documents |
| V12 | Seed subscription plan data |
| V13 | Alter investor preferences to arrays |
| V14 | Add investor status field |
| V15 | Add password reset token to users |
| V16 | Add TOTP secret to users (2FA) |
| V17 | Staff groups tables, loan/task group columns, task claiming |
| V21 | Add onboarding fields to tenants (timezone, notification_channel, date_format, number_format, agreement_mode, allow_external_upload, onboarding_completed) |
| V22 | Update staff groups entity model (colour, is_system, feature_access JSONB, field_visibility JSONB; drop permissions) |
| V23 | Create agreement_templates table (tagline, jurisdiction, clauses JSONB, page_config JSONB) |

All tenant-scoped tables include a `tenant_id` column with a foreign key to the `tenants` table.

---

## Environment Variables

| Variable | Default (dev) | Description |
|---|---|---|
| `DB_PASSWORD` | `repayintel` | PostgreSQL password |
| `JWT_SECRET` | dev key provided | HMAC-SHA256 signing key (min 256 bits) |
| `JWT_EXPIRY_MS` | `86400000` (24h) | JWT token expiration |
| `ENCRYPTION_KEY` | dev key provided | AES-256 key for sensitive field encryption (exactly 32 chars) |
| `FRONTEND_URL` | `http://localhost:5173` | Frontend URL for email links (invite, password reset) |
| `MAIL_HOST` | `smtp.gmail.com` | SMTP server host |
| `MAIL_PORT` | `587` | SMTP server port |
| `MAIL_USERNAME` | — | SMTP username |
| `MAIL_PASSWORD` | — | SMTP password |

For local development, the `dev` profile provides sensible defaults — no environment variables are required. Email features require SMTP configuration.

---

## Multi-Tenancy Model

```
Request → JwtAuthFilter (extract tenantId from JWT)
        → TenantFilter (set TenantContext ThreadLocal)
        → Controller → Service → Repository
                                    ↓
                          TenantInterceptor (auto-set tenant_id on save)
                          Hibernate @Filter (auto-filter queries by tenant_id)
```

- Every authenticated request carries the tenant ID in the JWT
- `TenantContext` stores it in a ThreadLocal for the request lifecycle
- `TenantInterceptor` automatically sets `tenant_id` on all entity saves
- Hibernate `@Filter` ensures queries only return data for the current tenant
- Cross-tenant data access is impossible at the ORM level

---

## Real-Time Architecture

```
Backend NotificationService
    ↓ saves notification to DB
    ↓ sends via SimpMessagingTemplate
    ↓
STOMP Broker (/topic/notifications/{userId})
    ↓
Frontend useWebSocket hook (SockJS + STOMP)
    ↓ updates Zustand store (unread count)
    ↓ invalidates TanStack Query cache
    ↓
UI updates (bell badge, notification list)
```

Fallback: TanStack Query polls `GET /notifications/unread-count` every 2 minutes.
