# CrediLink - Multi-Tenant Credit Management Platform

CrediLink is a SaaS platform for managing investor-funded loans. It supports multiple tenants (lending organizations), each with their own isolated data, users, investors, and loan portfolios.

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│                        Frontend (SPA)                        │
│          React 19 · TypeScript · Vite · Tailwind CSS v4      │
│      TanStack Query · Zustand · React Hook Form + Zod v4     │
│                    http://localhost:5173                      │
└──────────────────────┬───────────────────────────────────────┘
                       │ REST API (JSON)
┌──────────────────────▼───────────────────────────────────────┐
│                     Backend (API Server)                      │
│      Kotlin 1.9 · Spring Boot 3.4.3 · Spring Security        │
│        JWT Auth · JPA/Hibernate · Flyway Migrations           │
│                    http://localhost:8080                      │
└──────────────────────┬───────────────────────────────────────┘
                       │ JDBC
┌──────────────────────▼───────────────────────────────────────┐
│                    PostgreSQL 16                              │
│              Shared DB · tenant_id isolation                  │
│                    localhost:5432                             │
└──────────────────────────────────────────────────────────────┘
```

## Key Features (Phase 1 MVP)

- **Multi-tenancy** — Shared database with `tenant_id` row-level isolation, enforced by Hibernate interceptor
- **Subscription plans** — STARTER (5 investors, 10 loans, 2 users), PROFESSIONAL (25/unlimited/5), ENTERPRISE (unlimited)
- **Role-based access** — OWNER, ADMIN, LOAN_OFFICER, FINANCE, INVESTOR
- **JWT authentication** — Stateless tokens with tenant-aware claims
- **Investor onboarding** — Full investor profiles with KYC document upload and next-of-kin
- **Loan management** — Create loans, track status (PENDING → ACTIVE → CLOSED), multiple interest models
- **Interest models** — Compounded Bullet, Non-Compound Monthly, Non-Compound Bullet
- **Repayment scheduling** — Auto-generated schedules with payment tracking
- **Dashboards** — Role-specific dashboards (Admin overview, Loan Officer portfolio)
- **Audit trail** — Immutable append-only audit log for all operations
- **Data encryption** — AES-256-GCM encryption for sensitive fields (bank account numbers)
- **Plan enforcement** — Server-side checks before create operations

## Tech Stack

### Backend
| Technology | Version | Purpose |
|---|---|---|
| Kotlin | 1.9.25 | Language |
| Spring Boot | 3.4.3 | Framework |
| Spring Security | — | Authentication & authorization |
| Spring Data JPA | — | Data access |
| PostgreSQL | 16 | Database |
| Flyway | — | Database migrations (12 migrations) |
| JJWT | 0.12.6 | JWT token handling |
| springdoc-openapi | 2.8.4 | Swagger/OpenAPI documentation |
| MockK | 1.13.13 | Kotlin mocking (tests) |
| Gradle Kotlin DSL | 8.12 | Build tool |
| Java | 17 | Runtime |

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| React | 19.2 | UI framework |
| TypeScript | 5.9 | Language |
| Vite | 7.3 | Bundler & dev server |
| Tailwind CSS | 4.2 | Styling |
| TanStack Query | 5.90 | Server state management |
| TanStack Table | 8.21 | Data tables |
| Zustand | 5.0 | Client state management |
| React Hook Form | 7.71 | Forms |
| Zod | 4.3 | Schema validation |
| React Router | 7.13 | Routing |
| Recharts | 3.8 | Charts |
| Axios | 1.13 | HTTP client |
| Sonner | 2.0 | Toast notifications |
| Vitest | 4.0 | Unit testing |

## Project Structure

```
credilink/
├── backend/
│   └── src/main/kotlin/com/credilink/
│       ├── config/          # Spring config (Security, CORS, OpenAPI, Hibernate)
│       ├── controller/      # REST controllers (7)
│       ├── dto/             # Request/response DTOs
│       ├── entity/          # JPA entities (16)
│       ├── enums/           # Enumerations (17)
│       ├── exception/       # Custom exceptions & global handler
│       ├── mapper/          # Entity ↔ DTO mappers
│       ├── notification/    # Notification service
│       ├── repository/      # Spring Data repositories (14)
│       ├── scheduler/       # Scheduled tasks
│       ├── security/        # JWT filter, encryption converter
│       ├── service/         # Business logic (9 services)
│       ├── tenant/          # Multi-tenancy (TenantContext, TenantFilter)
│       └── util/            # Utilities
├── frontend/
│   └── src/
│       ├── api/             # Axios client & API modules
│       ├── components/      # Reusable UI components
│       ├── hooks/           # Custom React hooks
│       ├── lib/             # Utilities (currency, date formatting)
│       ├── pages/           # Page components (14+)
│       ├── routes/          # Route definitions
│       ├── schemas/         # Zod validation schemas
│       ├── stores/          # Zustand stores (auth, tenant, ui)
│       └── types/           # TypeScript type definitions
├── docs/                    # Documentation
├── docker-compose.yml       # Full-stack Docker setup
└── .env.example             # Environment variable template
```

## API Endpoints

All endpoints are prefixed with `/api/v1/`.

| Controller | Endpoints | Auth |
|---|---|---|
| **Auth** | `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/forgot-password`, `POST /auth/reset-password` | Public |
| **Tenants** | `POST /tenants/signup` (public), `GET /tenants/me`, `PUT /tenants/me`, `GET /tenants/me/usage` | Mixed |
| **Users** | CRUD, `POST /users/invite`, `POST /users/accept-invite` (public) | Protected |
| **Investors** | CRUD, KYC document upload | Protected |
| **Loans** | CRUD, status transitions, repayment schedule management | Protected |
| **Dashboard** | `GET /dashboard/admin`, `GET /dashboard/loan-officer` | Protected |
| **Audit Logs** | `GET /audit-logs` (Admin/Owner only) | Protected |

## Frontend Routes

| Path | Page | Access |
|---|---|---|
| `/login` | Login | Public |
| `/signup` | Tenant Signup | Public |
| `/invite/:token` | Accept Invitation | Public |
| `/forgot-password` | Forgot Password | Public |
| `/reset-password` | Reset Password | Public |
| `/dashboard` | Admin Dashboard | Protected |
| `/dashboard/loan-officer` | Loan Officer Dashboard | Protected |
| `/investors` | Investor List | Protected |
| `/investors/new` | Investor Onboarding | Protected |
| `/investors/:id` | Investor Detail | Protected |
| `/loans` | Loan List | Protected |
| `/loans/new` | Create Loan | Protected |
| `/loans/:id` | Loan Detail | Protected |
| `/settings` | Tenant Settings | Protected |
| `/settings/profile` | Profile Settings | Protected |
| `/settings/subscription` | Subscription Management | Protected |
| `/audit-logs` | Audit Log | Protected (Admin/Owner) |

---

## Running Locally

### Prerequisites

- **Java 17+** (for the backend)
- **Node.js 18+** and **npm** (for the frontend)
- **Docker** (for PostgreSQL, or a local PostgreSQL 16 instance)
- **Gradle 8.12** (wrapper included in the project)

### Option A: Docker PostgreSQL + Local Backend/Frontend (Recommended for dev)

#### 1. Start PostgreSQL

```bash
docker compose up db -d
```

This starts PostgreSQL 16 on `localhost:5432` with database `credilink`, user `credilink`, password `credilink`.

#### 2. Start the Backend

```bash
cd backend
./gradlew bootRun
```

The backend starts on **http://localhost:8080** with the `dev` profile. Flyway runs all 12 migrations automatically on startup.

#### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend starts on **http://localhost:5173**.

### Option B: Full Docker Compose

```bash
# Copy environment template
cp .env.example .env

# Start all services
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
3. Enter: `<your-jwt-token>` (without the "Bearer " prefix — it's added automatically)
4. All subsequent requests will include the token

---

## Testing the MVP

### Step 1: Create a Tenant (Sign Up)

Use Swagger UI or curl:

```bash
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

This creates a new tenant on the STARTER plan and an OWNER user. Save the `token` from the response.

### Step 2: Log In (Frontend)

1. Open http://localhost:5173/login
2. Enter the email and password from signup
3. You'll land on the Admin Dashboard

### Step 3: Onboard an Investor

1. Navigate to **Investors** → **New Investor**
2. Fill in the investor details (name, email, phone, national ID, etc.)
3. Add next-of-kin information
4. Submit the form

Or via curl:

```bash
curl -X POST http://localhost:8080/api/v1/investors \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "firstName": "John",
    "surname": "Smith",
    "email": "john@example.com",
    "phone": "+254712345678",
    "nationalId": "12345678",
    "preferredCurrency": "KES",
    "preferredChannel": "EMAIL"
  }'
```

### Step 4: Create a Loan

1. Navigate to **Loans** → **New Loan**
2. Select the investor, set principal amount, interest rate, term, and interest model
3. Submit — the loan starts in PENDING status

### Step 5: Explore the Dashboard

- **Admin Dashboard** (`/dashboard`) — Shows total investors, active loans, portfolio value, collection rate
- **Loan Officer Dashboard** (`/dashboard/loan-officer`) — Shows personal loan portfolio stats

### Step 6: Check Audit Logs

Navigate to **Audit Logs** to see a trail of all create/update/delete operations.

### Step 7: Manage Settings

- **Tenant Settings** (`/settings`) — Update organization details
- **Subscription** (`/settings/subscription`) — View current plan and limits
- **Profile** (`/settings/profile`) — Update your profile

### Step 8: Invite a User

Via the API (user management UI is role-restricted):

```bash
curl -X POST http://localhost:8080/api/v1/users/invite \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <token>" \
  -d '{
    "email": "officer@acme.com",
    "firstName": "Mike",
    "lastName": "Johnson",
    "role": "LOAN_OFFICER"
  }'
```

### Plan Limits to Test

On the STARTER plan, try exceeding these limits to verify enforcement:
- **5 investors** — Creating a 6th should fail
- **10 loans** — Creating an 11th should fail
- **2 users** — Inviting a 3rd should fail

---

## Running Tests

### Backend Tests

```bash
cd backend
./gradlew test
```

Tests include:
- `InterestCalculatorTest` — 7 tests for all interest models
- `AuthServiceTest` — 6 tests for authentication logic
- `TenantServiceTest` — 3 tests for tenant operations
- `PlanEnforcementTest` — 6 tests for subscription plan limits
- `LoanServiceTest` — 4 tests for loan operations
- `AuthControllerTest` — 4 controller integration tests
- `TenantControllerTest` — 4 controller integration tests

### Frontend Tests

```bash
cd frontend
npm test          # Watch mode
npm run test:run  # Single run
```

Tests include:
- `auth.store.test.ts` — 9 tests for auth state management
- `LoginPage.test.tsx` — 5 tests for login page rendering and interactions

---

## Database Schema

Flyway manages 12 migrations:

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

All tenant-scoped tables include a `tenant_id` column with a foreign key to the `tenants` table.

---

## Environment Variables

| Variable | Default (dev) | Description |
|---|---|---|
| `DB_PASSWORD` | `credilink` | PostgreSQL password |
| `JWT_SECRET` | dev key provided | HMAC-SHA256 signing key (min 256 bits) |
| `JWT_EXPIRY_MS` | `86400000` (24h) | JWT token expiration |
| `ENCRYPTION_KEY` | dev key provided | AES-256 key for sensitive field encryption (exactly 32 chars) |
| `MAIL_HOST` | `smtp.gmail.com` | SMTP server host |
| `MAIL_PORT` | `587` | SMTP server port |
| `MAIL_USERNAME` | — | SMTP username |
| `MAIL_PASSWORD` | — | SMTP password |

For local development, the `dev` profile provides sensible defaults — no environment variables are required.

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
