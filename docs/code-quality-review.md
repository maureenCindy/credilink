# CrediLink Code Quality Review

**Initial Date:** 2026-03-18
**Last Updated:** 2026-03-19
**Scope:** Full backend (Kotlin/Spring Boot) and frontend (React/TypeScript) codebase

---

## Table of Contents

1. [Summary](#summary)
2. [Backend Issues](#backend-issues)
   - [Critical: N+1 Queries](#critical-n1-queries)
   - [Critical: Security](#critical-security)
   - [High: Input Validation](#high-input-validation)
   - [High: Architecture & Design](#high-architecture--design)
   - [High: Business Logic](#high-business-logic)
   - [High: Performance](#high-performance)
   - [Medium: Kotlin Idioms](#medium-kotlin-idioms)
   - [Medium: Clean Code](#medium-clean-code)
   - [Medium: Database](#medium-database)
   - [Medium: Configuration](#medium-configuration)
   - [Medium: Reliability](#medium-reliability)
3. [Frontend Issues](#frontend-issues)
   - [High: God Components](#high-god-components)
   - [High: TypeScript Safety](#high-typescript-safety)
   - [High: Error Handling](#high-error-handling)
   - [Medium: React Patterns](#medium-react-patterns)
   - [Medium: State Management](#medium-state-management)
   - [Medium: Code Duplication](#medium-code-duplication)
   - [Medium: Accessibility](#medium-accessibility)
   - [Low: Performance](#low-performance)
4. [Priority Roadmap](#priority-roadmap)

---

## Summary

| Area | Critical | High | Medium | Low | Fixed | Open |
|------|----------|------|--------|-----|-------|------|
| Backend | 5 | 10 | 12 | 1 | 11 | 28 |
| Frontend | 0 | 13 | 14 | 3 | 4 | 30 |
| **Total** | **5** | **23** | **26** | **4** | **15** | **58** |

Since initial review: **15 items fixed**, **7 new items discovered**, **58 remain open**.

---

## Backend Issues

### Critical: N+1 Queries

#### B-01: ReportService loads all records then filters in memory

**File:** `service/ReportService.kt` (lines 118, 148)

**Problem:** Calls `findAll()` on repositories then filters by tenantId in Kotlin, loading entire tables into memory. Two instances remain: `repaymentScheduleRepository.findAll().filter` and `investorRepository.findAll().filter`.

**Impact:** With 100K records across tenants, this causes memory bloat and slow queries.

**Resolution:** Add tenant-scoped repository methods and use them directly.

```kotlin
val schedules = repaymentScheduleRepository.findByTenantId(tenantId)
val investors = investorRepository.findByTenantId(tenantId)
```

---

#### ✅ B-02: TaskService.enrichTaskResponse makes 5+ queries per task

**Status:** FIXED — Batch `enrichTaskResponses()` method added. Pre-loads all users, loans, groups, sub-task counts, comment counts, and attachment counts in bulk. List endpoints (`getTasks`, `getSubTasks`) use batch method; single-task endpoints still use individual enrichment (appropriate).

---

#### B-03: PaymentService.enrichPaymentResponse has same N+1 pattern

**File:** `service/PaymentService.kt` (lines 303-315)

**Problem:** For each payment in a paginated list, individual DB calls fetch loan, user, and repayment schedule. Both `getPayments()` and `getPaymentsByLoan()` map over results calling `enrichPaymentResponse()` per item.

**Resolution:** Same batch-loading approach as B-02.

---

#### B-34: ReportDataService massive N+1 — nested loops (NEW)

**File:** `service/ReportDataService.kt` (lines 43-77)

**Problem:** `getInvestorStatement()` has triple-nested N+1: iterates investors, then per-investor fetches loans, then per-loan fetches schedules (twice).

```kotlin
return investors.map { investor ->
    val loans = loanRepository.findByInvestorIdAndTenantId(investor.id!!, tenantId)  // per investor
    val loanRows = loans.map { loan ->
        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(loan.id!!)  // per loan
    }
    val allSchedules = loans.flatMap { loan ->
        repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(loan.id!!)  // per loan again
    }
}
```

**Impact:** For 100 investors with 50 loans each = 10,000+ DB queries.

**Resolution:** Batch-fetch all loans for all investors, then batch-fetch all schedules for all loan IDs.

---

### Critical: Security

#### ✅ B-04: Cookie secure flag hardcoded to false

**Status:** FIXED — Now dynamically set based on `frontendUrl.startsWith("https")`. SameSite attribute also toggles between `None` (HTTPS) and `Lax` (HTTP).

---

#### B-05: YOCO webhook signature verification is optional

**File:** `service/BillingService.kt` (lines 137-142)

**Problem:** Signature verification only runs if `webhookSecret` is configured and non-blank. If missing, unsigned webhooks are accepted silently.

**Resolution:** Fail loudly if webhook secret is missing when webhook is called.

```kotlin
fun handleWebhook(payload: String, signature: String?) {
    require(yocoProperties.webhookSecret.isNotBlank()) { "Webhook secret not configured" }
    if (signature.isNullOrBlank() || !verifySignature(payload, signature)) {
        throw SecurityException("Invalid webhook signature")
    }
}
```

---

#### B-06: No rate limiting on auth endpoints

**File:** `controller/AuthController.kt`

**Problem:** OTP request, login, and password reset endpoints have no rate limiting.

**Impact:** Brute force attacks, OTP flooding, account enumeration.

**Resolution:** Add a rate limiter (e.g., Bucket4j or Spring Cloud Gateway rate limit).

---

#### ✅ B-07: Tenant isolation not consistently enforced

**Status:** FIXED — `InvestorPaymentMethodService` now uses `findByIdAndTenantId()` for all entity lookups.

---

### High: Input Validation

#### B-08: RestTemplate / HttpClient instantiated directly, not injectable

**Files:** `service/BillingService.kt` (line 42), `service/WebhookSmsSender.kt` (line 25)

**Problem:** `private val restTemplate = RestTemplate()` — no connection pooling, timeout config, interceptors, or testability.

**Resolution:** Inject via Spring `@Bean` with timeout configuration.

---

#### ✅ B-09: No file validation on upload endpoints

**Status:** FIXED — `FileStorageService` validates empty files, enforces 10MB limit, and allowlists MIME types (JPEG, PNG, GIF, PDF, DOC, DOCX).

---

#### B-10: Weak email validation in investor import

**File:** `service/InvestorImportService.kt` (line 137)

**Problem:** `if (!email.contains("@"))` — accepts strings like `@` or `user@` as valid.

**Resolution:** Use a proper email regex or Jakarta `@Email` validator.

---

#### B-11: No string length constraints on DTOs

**File:** `dto/request/CreateInvestorRequest.kt` and all other request DTOs.

**Problem:** Fields have `@NotBlank` but no max length, allowing 1M+ character strings. No `@Size` annotations found on any request DTO in the codebase.

**Resolution:** Add `@Size` constraints to all string fields.

---

#### B-12: Missing date range validation in loan creation

**File:** `service/LoanService.kt` (lines 96-98)

**Problem:** Only checks maturity > disbursement, not for past dates or unrealistic ranges.

---

### High: Architecture & Design

#### B-13: God class — PaymentService has 12 injected dependencies

**File:** `service/PaymentService.kt`

**Problem:** 8 repositories + 4 services injected. Handles payment recording, approval, enrichment, file upload, and notifications.

**Resolution:** Extract `PaymentEnrichmentService` and `PaymentNotificationService`.

---

#### B-14: Permission checking duplicated in every controller

**Files:** `InvestorController.kt`, `LoanController.kt`, `PaymentController.kt`, etc.

**Problem:** Each controller has its own identical `requireAccess()` helper. No AOP aspect exists in the codebase.

**Resolution:** Create a shared `@RequiresPermission` annotation with AOP aspect.

---

#### ✅ B-15: AuditLog entity returned directly in API responses

**Status:** FIXED — `AuditLogController` now maps to `AuditLogResponse` DTO via `it.toResponse()`.

---

#### B-16: Long method — InvestorImportService.importFromFile (~130 lines)

**File:** `service/InvestorImportService.kt` (lines 70-200)

**Problem:** Single method handles file parsing, row validation, entity building, and persistence.

**Resolution:** Split into `parseFile()`, `validateRow()`, `buildInvestorFromRow()`, `persistBatch()`.

---

### High: Business Logic

#### ✅ B-26: Dashboard overdue metrics ignore PENDING entries past due date

**Status:** FIXED — Overdue queries now include PENDING status with date-based filtering.

---

#### ✅ B-27: Overdue amount sums wrong field (outstandingBalance)

**Status:** FIXED — Now sums `expectedAmount - actualAmountPaid` per period.

---

#### ✅ B-28: Collection rate metric requires payments before activating

**Status:** FIXED — Metric now always activated.

---

#### ✅ B-29: Diversification score hardcoded to 100% for single investor

**Status:** FIXED — Uses linear scale based on max exposure percentage.

---

#### ✅ B-30: requireFullInvestorVisibility blocks document endpoints

**Status:** FIXED — Removed from document endpoints.

---

### High: Performance

#### B-31: Dashboard service runs 15+ sequential database queries

**File:** `service/DashboardService.kt`

**Problem:** Admin dashboard executes 15+ individual repository calls sequentially. Additionally, `buildHealthScore()` (line 529) has N+1: `loanIds.flatMap { repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(it) }`.

**Resolution:** Batch related queries using single custom `@Query` returning multiple aggregates, or parallelize with coroutines.

---

#### B-32: Google OAuth token verification has no timeout

**File:** `service/GoogleAuthService.kt` (lines 29, 41)

**Problem:** `HttpClient.newHttpClient()` created with default settings — no connect/read timeout. The blocking `send()` call hangs indefinitely if Google's tokeninfo endpoint is unresponsive.

**Resolution:** Configure timeout on HttpClient builder.

```kotlin
private val httpClient = HttpClient.newBuilder()
    .connectTimeout(Duration.of(5, ChronoUnit.SECONDS))
    .build()
```

---

#### B-35: DashboardService.buildHealthScore N+1 in schedule loading (NEW)

**File:** `service/DashboardService.kt` (line 529)

**Problem:** `loanIds.flatMap { repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(it) }` — individual query per loan ID inside a loop.

**Resolution:** Add batch repository method: `findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(loanIds)`.

---

### Medium: Kotlin Idioms

#### B-17: Excessive `!!` non-null assertions

**Files:** `RepaymentService.kt`, `LoanService.kt`, `TenantService.kt`, `StaffGroupService.kt`, and many others.

**Problem:** `loan.repaymentPeriods!!`, `group.id!!`, etc. — runtime NPE instead of graceful error.

**Resolution:** Use safe calls with meaningful errors: `?: throw IllegalStateException("...")`.

---

#### B-18: `var` on collection fields that should be `val`

**File:** `entity/Loan.kt` (lines 89-93)

**Problem:** `var repaymentSchedules: MutableList<...>` — the list is mutable, the reference shouldn't be reassignable.

---

#### B-19: Inconsistent null handling patterns

**Files:** Various services mix `?.let { }`, `if (x != null)`, and `!!`.

---

### Medium: Clean Code

#### B-20: Magic numbers scattered through services

**Files:** `UserService.kt` (7-day token expiry), `TaskService.kt` (8:00 AM reminder time).

**Resolution:** Extract to `application.yml` config properties.

---

#### B-21: Inconsistent error handling — generic Exception catches

**Files:** `NotificationService.kt`, `NotificationScheduler.kt`, `UserService.kt`

**Problem:** Catch blocks use generic `Exception` and only log — errors are silently swallowed. Scheduler failures mean critical business notifications can fail without alerting operations.

**Resolution:** Catch specific exceptions; propagate or retry where appropriate.

---

#### B-22: Missing logging for business events

**File:** `service/PaymentService.kt`

**Problem:** No logging for payment recorded, approved, or rejected events.

---

#### B-39: NotificationService double-save pattern (NEW)

**File:** `service/NotificationService.kt` (lines 85-104)

**Problem:** Saves notification, then immediately saves again after setting status — redundant UPDATE.

**Resolution:** Set all fields before initial save, or rely on JPA dirty-checking within the transaction.

---

### Medium: Database

#### ✅ B-23: Missing indexes on frequently queried columns

**Status:** FIXED — All four critical indexes (users.email, loans.tenant_status, payments.tenant_status, audit_logs.entity) exist in migrations.

---

#### B-24: CascadeType.ALL with orphanRemoval risks accidental data loss

**File:** `entity/Investor.kt` (lines 63-70)

**Problem:** Deleting an investor cascades deletion to all KYC documents and loan references, destroying audit trail.

**Resolution:** Use `CascadeType.PERSIST, CascadeType.MERGE` only.

---

### Medium: Configuration

#### B-25: Frontend URL has default localhost in production-facing code

**File:** `service/UserService.kt` (line 38)

**Problem:** `@Value("\${app.frontend-url:http://localhost:5173}")` — if env var missing, production invite emails contain localhost links.

**Resolution:** Remove default; fail fast on startup.

---

#### B-33: Synchronous audit log write blocks every request

**File:** `service/AuditService.kt`

**Problem:** Audit log insertion runs synchronously in the request thread. Adds ~10-20ms to every audited request.

**Resolution:** Fire audit logging asynchronously with `@Async`.

---

#### B-38: Hardcoded Google Client ID in application-dev.yml (NEW)

**File:** `application-dev.yml` (lines 4-28)

**Problem:** Real Google OAuth Client ID committed to source control. Dev config also contains hardcoded JWT secret and encryption key.

**Resolution:** Use environment variables with `.env.example` template. Never commit real OAuth credentials.

---

### Medium: Reliability

#### B-37: Scheduler missing distributed locking (NEW)

**File:** `scheduler/NotificationScheduler.kt`

**Problem:** Scheduled methods have no concurrency controls. With multiple application instances (clustering), tasks execute on all instances simultaneously, causing duplicate notifications and audit log entries.

**Resolution:** Add `@SchedulerLock` (ShedLock) or similar distributed locking mechanism.

---

#### B-40: InvestorImportService missing resource cleanup (NEW)

**File:** `service/InvestorImportService.kt` (lines 215-240)

**Problem:** `XSSFWorkbook` created but closed outside try-with-resources. If an exception occurs before `workbook.close()`, the resource leaks.

**Resolution:** Use Kotlin's `use {}` block: `XSSFWorkbook(inputStream).use { workbook -> ... }`.

---

## Frontend Issues

### High: God Components

#### F-01: SettingsPage.tsx is ~2125 lines

**File:** `pages/settings/SettingsPage.tsx`

**Problem:** Still 2,125 lines. Some extraction has occurred (CommsConfigTab, StaffGroupEditor are separate files), but the core file remains monolithic.

**Resolution:** Extract remaining tabs into separate files.

---

#### F-02: TaskListPage.tsx is ~1000 lines

**File:** `pages/tasks/TaskListPage.tsx`

**Problem:** Handles CRUD, filtering, bulk actions, detail panel, and multiple modals.

**Resolution:** Extract TaskFilterBar, TaskDetailPanel, and CreateTaskModal.

---

#### F-03: LoanDetailPage.tsx has mixed concerns (827 lines)

**File:** `pages/loans/LoanDetailPage.tsx`

**Problem:** Contains local formatting functions (`fmtCurrency`, `fmtDate`), data fetching, multiple tab panels, and modal logic — despite shared formatting utilities existing in `lib/`.

**Resolution:** Import from `lib/format.ts` and `lib/currency.ts`; extract tab content components.

---

#### F-32: Additional oversized components (NEW)

**Files:**
- `pages/dashboard/AdminDashboardPage.tsx` — 821 lines, 15+ chart/metric sections inline
- `pages/loans/CreateLoanPage.tsx` — 619 lines, multi-step form with inline step validators

**Resolution:** Extract chart sections into individual components; extract form steps.

---

### High: TypeScript Safety

#### F-04: `any` type used for error handling everywhere

**Files:** 9+ instances of `(error: any)` in `useInvestors.ts` alone; 15+ `as any` casts across the codebase.

**Problem:** No shared `getErrorMessage()` utility exists in `lib/`.

**Resolution:** Create typed error utility and replace all casts.

```typescript
// lib/api-error.ts
export function getErrorMessage(error: unknown, fallback = 'An error occurred'): string {
  if (error instanceof AxiosError && error.response?.data?.message) {
    return error.response.data.message
  }
  return fallback
}
```

---

#### F-05: Missing discriminated unions for modal state

**File:** `pages/investors/InvestorListPage.tsx` (lines 103-110)

**Problem:** Four separate `useState<X | null>` calls for modals — multiple can be open simultaneously.

---

#### F-06: Implicit parameter typing coupled to API layer

**File:** `hooks/useInvestors.ts`

**Problem:** `Parameters<typeof investorsApi.create>[0]` instead of explicit request types.

---

### High: Error Handling

#### F-07: Inconsistent error message extraction (3+ patterns)

**Files:** Various hooks and pages use different patterns for extracting error messages.

---

#### F-08: JSON.parse without try-catch

**File:** `pages/audit/AuditLogPage.tsx`

**Problem:** `JSON.stringify(JSON.parse(entry.beforeState), null, 2)` — invalid JSON crashes the component.

---

#### F-09: Silent failure on file download

**File:** `pages/loans/tabs/PaymentHistoryTab.tsx`

**Problem:** Catch block swallows error with no user feedback.

---

#### F-10: Console.error in production code

**File:** `hooks/useInvestors.ts`

---

#### F-31: Missing Error Boundary (NEW)

**Problem:** No `ErrorBoundary` component found in the codebase. A single component render error crashes the entire application with a white screen.

**Resolution:** Create an `ErrorBoundary` component and wrap route-level components.

```tsx
class ErrorBoundary extends React.Component<Props, State> {
  static getDerivedStateFromError(error: Error) { return { hasError: true, error } }
  render() {
    if (this.state.hasError) return <ErrorFallback error={this.state.error} />
    return this.props.children
  }
}
```

---

#### F-33: API client silently swallows errors on token refresh (NEW)

**File:** `api/client.ts` (line 41)

**Problem:** `catch { useAuthStore.getState().logout() }` — if token refresh fails for any reason (network error, server error), the user is silently logged out with no feedback.

**Resolution:** Distinguish between 401 (expired token — logout) and network errors (show retry prompt).

---

### Medium: React Patterns

#### F-11: Inline function creation in list renders

**File:** `pages/loans/LoanListPage.tsx`

---

#### F-12: Formatting functions passed as props through multiple levels

**File:** `pages/loans/LoanDetailPage.tsx`

**Problem:** `<ScheduleTab fmtCurrency={fmtCurrency} fmtDate={fmtDate} />` — shared utilities exist in `lib/` but aren't used.

---

#### F-13: Complex IIFE patterns in JSX

**File:** `pages/loans/LoanDetailPage.tsx`

---

#### F-14: Missing React.memo for static list item components

**File:** `components/common/BulkActionsBar.tsx`

---

#### F-15: Missing loading states inside modals

**File:** `components/investors/ImportInvestorsModal.tsx`

---

### Medium: State Management

#### F-16: Separate queries for investor status counts

**File:** `pages/investors/InvestorListPage.tsx` (lines 131-133)

**Problem:** Three separate `useInvestors()` calls just to get counts — 3 unnecessary API calls.

**Resolution:** Create a dedicated `GET /investors/status-counts` endpoint.

---

#### F-17: Stale closures in mutation callbacks

**File:** `pages/loans/LoanDetailPage.tsx`

---

#### F-18: Missing query invalidation for dependent data

**Problem:** After creating a loan, investor detail (which shows loan count) is not invalidated.

---

### Medium: Code Duplication

#### F-19: Duplicate formatting functions across files (partially addressed)

**Problem:** Shared utilities exist (`lib/format.ts`, `lib/currency.ts`, `lib/date.ts`) but are not used consistently. `LoanDetailPage.tsx`, `TaskDetailPage.tsx`, and `ReportsPage.tsx` still define their own local `fmtDate()` and `fmtCurrency()`.

**Resolution:** Replace all local definitions with imports from shared utilities.

---

#### F-20: Duplicate status badge rendering logic

**Files:** Multiple pages render status badges with the same color-mapping pattern.

---

### Medium: Accessibility

#### F-21: Missing aria-labels on icon-only buttons

**File:** `pages/loans/LoanListPage.tsx`

---

#### F-22: Clickable table rows not keyboard accessible

**File:** `pages/audit/AuditLogPage.tsx`

---

#### F-23: Form inputs missing associated labels

**File:** `pages/settings/ExchangeRatesPage.tsx`

---

#### F-34: InvestorForm MultiSelect missing aria attributes (NEW)

**File:** `pages/investors/InvestorForm.tsx` (lines 18-126)

**Problem:** Custom MultiSelect component lacks `aria-label`, `role="listbox"`, `aria-expanded`, and `aria-haspopup` attributes.

**Resolution:** Add proper ARIA attributes to the custom dropdown.

---

### Low: Performance

#### ✅ F-24: No code splitting for route pages

**Status:** FIXED — All page routes use `React.lazy()` with `SuspenseWrapper` fallback.

---

#### F-25: Heavy modals not lazy-loaded

**File:** `pages/investors/InvestorListPage.tsx`

---

#### F-26: Date calculations on every render in loan list

**File:** `pages/loans/LoanListPage.tsx`

---

#### F-27: Missing form update throttling for loan preview

**File:** `pages/loans/CreateLoanPage.tsx`

---

### High: Environment & Auth

#### ✅ F-28: Auth bootstrap missing VITE_API_URL prefix

**Status:** FIXED — Refresh token call now prefixed with `VITE_API_URL`.

---

### Medium: React Patterns (continued)

#### ✅ F-29: AppLayout lazy-loaded causing missing header

**Status:** FIXED — AppLayout imported eagerly.

---

#### ✅ F-30: Mobile download fails — anchor not attached to DOM

**Status:** FIXED — Anchor appended to DOM before click.

---

## Priority Roadmap

### Phase 1 — Critical + Quick Wins (Week 1)

| ID | Issue | Effort | Notes |
|----|-------|--------|-------|
| B-01 | ReportService findAll → findByTenantId | Small | 2 lines to change + add repo methods |
| B-34 | ReportDataService nested N+1 loops | Medium | Batch-fetch investors→loans→schedules |
| B-05 | Make webhook signature verification mandatory | Small | Add `require()` guard |
| B-03 | PaymentService batch enrichment | Medium | Same pattern as B-02 (already done) |
| F-04 | Create `getErrorMessage()` utility | Small | Single file, then find-replace |
| F-31 | Add Error Boundary | Small | One component + wrap in App.tsx |
| F-33 | Fix silent logout on refresh error | Small | Distinguish 401 from network errors |

### Phase 2 — High (Week 2-3)

| ID | Issue | Effort | Notes |
|----|-------|--------|-------|
| B-06 | Add rate limiting to auth endpoints | Medium | Bucket4j or similar |
| B-08 | Inject RestTemplate/HttpClient as beans | Small | 2 files |
| B-32 | Google OAuth timeout | Small | 1 line config |
| B-31 | Dashboard query batching | Medium | Combine into aggregate queries |
| B-35 | DashboardService.buildHealthScore N+1 | Small | Batch schedule query |
| B-11 | Add @Size constraints to all DTOs | Small | Repetitive but important |
| B-14 | Extract permission checking to AOP aspect | Medium | One-time investment |
| F-01 | Split SettingsPage into separate files | Medium | |
| F-07 | Standardize error handling across hooks | Medium | Uses F-04 utility |
| F-19 | Replace local formatters with shared imports | Small | |

### Phase 3 — Medium (Week 4-5)

| ID | Issue | Effort | Notes |
|----|-------|--------|-------|
| B-37 | Add distributed scheduler locking | Medium | ShedLock integration |
| B-33 | Async audit logging | Small | @Async + thread pool config |
| B-38 | Remove hardcoded Google Client ID from dev yml | Small | Move to env vars |
| B-17 | Replace `!!` with safe null handling | Medium | Codebase-wide |
| B-20 | Extract magic numbers to config | Small | |
| F-02 | Split TaskListPage | Medium | |
| F-32 | Split AdminDashboardPage + CreateLoanPage | Medium | |
| F-05 | Discriminated union modal state | Small | |
| F-16 | Add investor status counts endpoint | Small | |
| F-34 | MultiSelect aria attributes | Small | |
| F-20 | Create reusable StatusBadge component | Small | |

### Phase 4 — Polish (Ongoing)

| ID | Issue | Effort | Notes |
|----|-------|--------|-------|
| B-10 | Stronger email validation in import | Small | |
| B-13 | Split PaymentService god class | Medium | |
| B-40 | Import resource cleanup (use {}) | Small | |
| B-39 | NotificationService double-save | Small | |
| F-12 | Stop passing formatters as props | Small | |
| F-22 | Keyboard accessibility on clickable rows | Small | |
| F-25 | Lazy-load heavy modals | Small | |
| F-27 | Debounce loan preview calculation | Small | |
