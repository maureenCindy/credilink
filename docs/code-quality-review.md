# CrediLink Code Quality Review

**Date:** 2026-03-18
**Scope:** Full backend (Kotlin/Spring Boot) and frontend (React/TypeScript) codebase

---

## Table of Contents

1. [Summary](#summary)
2. [Backend Issues](#backend-issues)
   - [Critical: N+1 Queries](#critical-n1-queries)
   - [Critical: Security](#critical-security)
   - [High: Input Validation](#high-input-validation)
   - [High: Architecture & Design](#high-architecture--design)
   - [Medium: Kotlin Idioms](#medium-kotlin-idioms)
   - [Medium: Clean Code](#medium-clean-code)
   - [Medium: Database](#medium-database)
   - [Medium: Configuration](#medium-configuration)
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

| Area | Critical | High | Medium | Low | Total |
|------|----------|------|--------|-----|-------|
| Backend | 8 | 16 | 13 | 0 | 37 |
| Frontend | 0 | 11 | 19 | 8 | 38 |
| **Total** | **8** | **27** | **32** | **8** | **75** |

---

## Backend Issues

### Critical: N+1 Queries

#### B-01: ReportService loads all records then filters in memory

**File:** `service/ReportService.kt`

**Problem:** Calls `findAll()` on repositories then filters by tenantId in Kotlin, loading entire tables into memory.

```kotlin
// Current
val schedules = repaymentScheduleRepository.findAll().filter { it.tenantId == tenantId }
val investors = investorRepository.findAll().filter { it.tenantId == tenantId }
```

**Impact:** With 100K records across tenants, this causes memory bloat and slow queries.

**Resolution:** Add tenant-scoped repository methods and use them directly.

```kotlin
// Fixed
val schedules = repaymentScheduleRepository.findByTenantId(tenantId)
val investors = investorRepository.findByTenantId(tenantId)
```

---

#### B-02: TaskService.enrichTaskResponse makes 5+ queries per task

**File:** `service/TaskService.kt` (lines 471-504)

**Problem:** For each task in a paginated list, individual DB calls fetch related entities.

```kotlin
val assignedToUser = task.assignedTo?.let { userRepository.findById(it).orElse(null) }
val assignedByUser = task.assignedBy?.let { userRepository.findById(it).orElse(null) }
val loan = task.loanId?.let { loanRepository.findById(it).orElse(null) }
val groupName = task.assignedGroupId?.let { staffGroupRepository.findById(it).orElse(null)?.name }
val claimedByUser = task.claimedBy?.let { userRepository.findById(it).orElse(null) }
```

**Impact:** 20 tasks x 5 queries = 100+ DB calls per page load.

**Resolution:** Batch-load related entities before mapping.

```kotlin
fun enrichTaskResponses(tasks: List<Task>): List<TaskResponse> {
    val userIds = tasks.flatMap { listOfNotNull(it.assignedTo, it.assignedBy, it.claimedBy) }.distinct()
    val users = userRepository.findAllById(userIds).associateBy { it.id }
    val loanIds = tasks.mapNotNull { it.loanId }.distinct()
    val loans = loanRepository.findAllById(loanIds).associateBy { it.id }
    // ... map using pre-loaded maps
}
```

---

#### B-03: PaymentService.enrichPaymentResponse has same N+1 pattern

**File:** `service/PaymentService.kt` (lines 290-302)

**Problem:** Same individual-query enrichment pattern as TaskService.

**Resolution:** Same batch-loading approach as B-02.

---

### Critical: Security

#### B-04: Cookie secure flag hardcoded to false

**File:** `controller/AuthController.kt` (line 83)

**Problem:**

```kotlin
val cookie = Cookie("refresh_token", refreshToken).apply {
    isHttpOnly = true
    secure = false  // Hardcoded - vulnerable to MITM in production
    path = "/api/v1/auth"
    maxAge = 7 * 24 * 60 * 60
}
```

**Impact:** In production over HTTP, refresh tokens can be intercepted.

**Resolution:** Make configurable via application.yml.

```yaml
# application.yml
app:
  cookies:
    secure: ${SECURE_COOKIES:false}
```

```kotlin
@Value("\${app.cookies.secure:false}") private val secureCookies: Boolean

// In method:
secure = secureCookies
```

---

#### B-05: YOCO webhook signature verification is optional

**File:** `service/BillingService.kt` (lines 137-142)

**Problem:**

```kotlin
if (yocoProperties.webhookSecret.isNotBlank()) {
    // Only verifies if secret is configured
}
```

**Impact:** If webhook secret is not set, any attacker can forge webhook events and upgrade tenants for free.

**Resolution:** Fail loudly if webhook secret is missing when webhook is called.

```kotlin
fun handleWebhook(payload: String, signature: String?) {
    require(yocoProperties.webhookSecret.isNotBlank()) {
        "Webhook secret not configured"
    }
    if (signature.isNullOrBlank() || !verifySignature(payload, signature)) {
        throw SecurityException("Invalid webhook signature")
    }
    // ...
}
```

---

#### B-06: No rate limiting on auth endpoints

**File:** `controller/AuthController.kt`

**Problem:** OTP request, login, and password reset endpoints have no rate limiting.

**Impact:** Brute force attacks, OTP flooding, account enumeration.

**Resolution:** Add a rate limiter (e.g., Bucket4j or Spring Cloud Gateway rate limit).

```kotlin
@RateLimited(requests = 5, window = "1m")
@PostMapping("/otp/request")
fun requestOtp(@RequestBody request: OtpRequest): ResponseEntity<ApiResponse<Unit>> { ... }
```

---

#### B-07: Tenant isolation not consistently enforced

**File:** `service/InvestorPaymentMethodService.kt`

**Problem:** Some methods access entities by ID without verifying the requesting user's tenantId matches.

**Resolution:** Always include tenantId in repository lookups or add a post-fetch verification.

```kotlin
fun getPaymentMethod(id: UUID, tenantId: UUID): InvestorPaymentMethod {
    val method = repository.findByIdAndTenantId(id, tenantId)
        ?: throw ResourceNotFoundException("Payment method not found")
    return method
}
```

---

#### B-08: RestTemplate instantiated directly, not injectable

**File:** `service/BillingService.kt` (line 42)

**Problem:**

```kotlin
private val restTemplate = RestTemplate()
```

**Impact:** Cannot mock for tests; no connection pooling, timeout config, or interceptors.

**Resolution:** Inject via Spring `@Bean`.

```kotlin
@Configuration
class RestTemplateConfig {
    @Bean
    fun restTemplate(): RestTemplate = RestTemplateBuilder()
        .setConnectTimeout(Duration.ofSeconds(10))
        .setReadTimeout(Duration.ofSeconds(30))
        .build()
}
```

---

### High: Input Validation

#### B-09: No file validation on upload endpoints

**File:** `controller/PaymentController.kt`

**Problem:** File upload accepts any file without size, type, or content validation.

**Resolution:** Add validation annotations and service-level checks.

```kotlin
@PostMapping("/proof")
fun uploadProof(
    @RequestParam("file") @ValidFile(maxSize = "5MB", types = ["image/png", "image/jpeg", "application/pdf"])
    file: MultipartFile
) { ... }
```

---

#### B-10: Weak email validation in investor import

**File:** `service/InvestorImportService.kt` (line 137)

**Problem:**

```kotlin
if (!email.contains("@")) {
    rowErrors.add(ImportRowError(rowNum, "Email", "Invalid email format"))
}
```

**Resolution:** Use a proper email regex or Jakarta `@Email` validator.

```kotlin
private val EMAIL_REGEX = Regex("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$")

if (!EMAIL_REGEX.matches(email)) {
    rowErrors.add(ImportRowError(rowNum, "Email", "Invalid email format"))
}
```

---

#### B-11: No string length constraints on DTOs

**File:** `dto/request/CreateInvestorRequest.kt`

**Problem:** Fields have `@NotBlank` but no max length, allowing 1M+ character strings.

**Resolution:** Add `@Size` constraints.

```kotlin
@field:NotBlank @field:Size(max = 100) val firstName: String,
@field:NotBlank @field:Size(max = 100) val surname: String,
@field:NotBlank @field:Size(max = 255) val email: String,
```

---

#### B-12: Missing date range validation in loan creation

**File:** `service/LoanService.kt` (lines 96-98)

**Problem:** Only checks maturity > disbursement, not for past dates or unrealistic ranges.

**Resolution:**

```kotlin
require(disbursementDate >= LocalDate.now().minusDays(30)) { "Disbursement date too far in the past" }
require(maturityDate <= disbursementDate.plusYears(50)) { "Maturity date unrealistically far" }
```

---

### High: Architecture & Design

#### B-13: God class - PaymentService has 12 injected dependencies

**File:** `service/PaymentService.kt` (lines 30-39)

**Problem:** 8 repositories + 4 services injected. Handles payment recording, approval, enrichment, file upload, and notifications.

**Resolution:** Extract into focused services.

- `PaymentEnrichmentService` — response mapping and batch loading
- `PaymentNotificationService` — notification triggers
- Keep `PaymentService` for core CRUD and business rules

---

#### B-14: Permission checking duplicated in every controller

**Files:** `InvestorController.kt`, `LoanController.kt`, `PaymentController.kt`, etc.

**Problem:** Each controller has its own `requireAccess()` helper.

```kotlin
private fun requireAccess(user: CustomUserDetails, entity: String, action: String) {
    if (!staffPermissionService.hasAccess(user.id, user.tenantId, user.role, entity, action)) {
        throw ForbiddenException("You do not have permission")
    }
}
```

**Resolution:** Create a shared AOP aspect or annotation.

```kotlin
@Target(AnnotationTarget.FUNCTION)
annotation class RequiresPermission(val entity: String, val action: String)

@Aspect
@Component
class PermissionAspect(private val staffPermissionService: StaffPermissionService) {
    @Before("@annotation(perm)")
    fun checkPermission(joinPoint: JoinPoint, perm: RequiresPermission) {
        // Extract user from method args, check permission
    }
}
```

---

#### B-15: AuditLog entity returned directly in API responses

**File:** `service/AuditService.kt` (lines 42-55)

**Problem:** JPA entity `AuditLog` is returned to the controller and serialized. Any DB schema change breaks the API contract.

**Resolution:** Create `AuditLogResponse` DTO and map via extension function.

---

#### B-16: Long method - InvestorImportService.importFromFile (~130 lines)

**File:** `service/InvestorImportService.kt` (lines 70-200)

**Problem:** Single method handles file parsing, row validation, entity building, and persistence.

**Resolution:** Split into `parseFile()`, `validateRow()`, `buildInvestorFromRow()`, `persistBatch()`.

---

### Medium: Kotlin Idioms

#### B-17: Excessive `!!` non-null assertions

**Files:** `RepaymentService.kt`, `LoanService.kt`, `TenantService.kt`, and many others.

**Problem:**

```kotlin
val periods = loan.repaymentPeriods!!
val disbursementDate = loan.disbursementDate!!
```

**Impact:** Runtime NPE instead of graceful error.

**Resolution:** Use safe calls with meaningful errors.

```kotlin
val periods = loan.repaymentPeriods
    ?: throw IllegalStateException("Loan ${loan.id} missing repaymentPeriods")
```

---

#### B-18: `var` on collection fields that should be `val`

**File:** `entity/Loan.kt` (lines 89-93)

**Problem:**

```kotlin
var repaymentSchedules: MutableList<RepaymentSchedule> = mutableListOf()
var loanDocuments: MutableList<LoanDocument> = mutableListOf()
```

**Resolution:** Change to `val` — the list is mutable, the reference shouldn't be reassignable.

---

#### B-19: Inconsistent null handling patterns

**Files:** Various services mix `?.let { }`, `if (x != null)`, and `!!`.

**Resolution:** Standardize: prefer `?.let` for single transformations, `if` for multi-line blocks, and avoid `!!` entirely.

---

### Medium: Clean Code

#### B-20: Magic numbers scattered through services

**File:** `UserService.kt` (line 88)

```kotlin
inviteTokenExpiresAt = Instant.now().plusSeconds(7 * 24 * 3600)
```

**File:** `TaskService.kt` (line 456)

```kotlin
val scheduledAt = reminderDate.atTime(LocalTime.of(8, 0)).atZone(tz).toInstant()
```

**Resolution:** Extract to application.yml config properties.

```yaml
app:
  invite-token-expiry-days: 7
  reminder-time: "08:00"
```

---

#### B-21: Inconsistent error handling - generic Exception catches

**File:** `service/NotificationService.kt` (lines 90-99)

**Problem:**

```kotlin
try {
    emailService.sendNotificationEmail(...)
} catch (e: Exception) {
    log.error("Failed to send email: {}", e.message)
    saved.deliveryStatus = DeliveryStatus.FAILED
}
```

**Resolution:** Catch specific exceptions. Network errors may be retryable; validation errors are not.

```kotlin
catch (e: MailSendException) {
    log.warn("Email delivery failed (retryable): {}", e.message)
} catch (e: IllegalArgumentException) {
    log.error("Email template error (non-retryable): {}", e.message)
}
```

---

#### B-22: Missing logging for business events

**File:** `service/PaymentService.kt`

**Problem:** No logging for payment recorded, approved, or rejected events.

**Resolution:** Add structured log statements at key business transitions.

```kotlin
log.info("Payment {} recorded for loan {} by user {}", payment.id, loan.loanCode, userId)
```

---

### Medium: Database

#### B-23: Missing indexes on frequently queried columns

**Problem:** No indexes on:
- `users.email` (used in `findByEmail`)
- `loans.status` (used in `countByStatus`)
- `payments.status` (used in filtered queries)
- `audit_logs.entity_id` (used in `getEntityAuditLogs`)

**Resolution:** Add a migration with the missing indexes.

```sql
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_loans_tenant_status ON loans(tenant_id, status);
CREATE INDEX idx_payments_tenant_status ON payments(tenant_id, status);
CREATE INDEX idx_audit_logs_entity ON audit_logs(tenant_id, entity_type, entity_id);
```

---

#### B-24: CascadeType.ALL with orphanRemoval risks accidental data loss

**File:** `entity/Investor.kt` (lines 63-70)

**Problem:**

```kotlin
@OneToMany(mappedBy = "investor", cascade = [CascadeType.ALL], orphanRemoval = true)
var kycDocuments: MutableList<KycDocument> = mutableListOf()
```

**Impact:** Deleting an investor cascades deletion to all KYC documents and loan references, destroying audit trail.

**Resolution:** Use `CascadeType.PERSIST, CascadeType.MERGE` only. Handle deletions explicitly.

---

### Medium: Configuration

#### B-25: Frontend URL has default localhost in production-facing code

**File:** `service/UserService.kt` (line 38)

```kotlin
@Value("\${app.frontend-url:http://localhost:5173}") private val frontendUrl: String
```

**Impact:** If env var is missing, production invite emails contain localhost links.

**Resolution:** Remove default; fail fast on startup if not set.

```kotlin
@Value("\${app.frontend-url}") private val frontendUrl: String
```

---

## Frontend Issues

### High: God Components

#### F-01: SettingsPage.tsx is ~2100 lines

**File:** `pages/settings/SettingsPage.tsx`

**Problem:** Contains SettingsPage, MyWorkspaceTab (with 6 sub-tabs), BillingTab, PlanUsageTab, IdentityTab, PreferencesTab, BrandingTab, StaffTab, and multiple shared helpers all in one file.

**Resolution:** Extract into separate files.

```
pages/settings/
  SettingsPage.tsx          (tab router only, ~80 lines)
  tabs/
    MyWorkspaceTab.tsx
    BillingTab.tsx
    PlanUsageTab.tsx
  sub-tabs/
    IdentityTab.tsx
    PreferencesTab.tsx
    BrandingTab.tsx
    StaffTab.tsx
  components/
    Section.tsx
    StatusPill.tsx
```

---

#### F-02: TaskListPage.tsx is ~1000 lines

**File:** `pages/tasks/TaskListPage.tsx`

**Problem:** Handles CRUD, filtering, bulk actions, detail panel, and multiple modals.

**Resolution:** Extract TaskFilterBar, TaskDetailPanel, and CreateTaskModal into separate components.

---

#### F-03: LoanDetailPage.tsx has mixed concerns

**File:** `pages/loans/LoanDetailPage.tsx`

**Problem:** Contains formatting functions (`fmtCurrency`, `fmtDate`, `fmtInterestModel`), data fetching, multiple tab panels, and modal logic.

**Resolution:** Move formatters to `lib/format.ts`, extract tab content components.

---

### High: TypeScript Safety

#### F-04: `any` type used for error handling everywhere

**Files:** Multiple hooks and pages.

**Problem:**

```tsx
// Pattern seen in 10+ files
onError: (error: any) => {
  toast.error(error?.response?.data?.message || 'Failed to...')
}

// And in JSX
{(activateLoan.error as any)?.response?.data?.message}
```

**Resolution:** Create a typed error utility.

```typescript
// lib/api-error.ts
import { AxiosError } from 'axios'

interface ApiErrorData {
  message: string
  errors?: Record<string, string[]>
}

export function getErrorMessage(error: unknown, fallback = 'An error occurred'): string {
  if (error instanceof AxiosError && error.response?.data?.message) {
    return error.response.data.message
  }
  return fallback
}
```

Then use everywhere:

```tsx
onError: (error) => toast.error(getErrorMessage(error, 'Failed to create loan'))
```

---

#### F-05: Missing discriminated unions for modal state

**File:** `pages/investors/InvestorListPage.tsx` (lines 103-110)

**Problem:** Four separate `useState<X | null>` calls for modals.

```tsx
const [viewInvestor, setViewInvestor] = useState<Investor | null>(null)
const [editInvestor, setEditInvestor] = useState<Investor | null>(null)
const [statusModalInvestors, setStatusModalInvestors] = useState<Investor[] | null>(null)
const [deleteModalInvestors, setDeleteModalInvestors] = useState<Investor[] | null>(null)
```

**Impact:** Multiple modals can be open simultaneously.

**Resolution:**

```typescript
type ModalState =
  | { mode: 'view'; investor: Investor }
  | { mode: 'edit'; investor: Investor }
  | { mode: 'status'; investors: Investor[] }
  | { mode: 'delete'; investors: Investor[] }
  | null

const [modal, setModal] = useState<ModalState>(null)
```

---

#### F-06: Implicit parameter typing coupled to API layer

**File:** `hooks/useInvestors.ts` (line 33)

```tsx
mutationFn: (data: Parameters<typeof investorsApi.create>[0]) =>
    investorsApi.create(data).then((res) => res.data),
```

**Resolution:** Use explicit request types from `types/` instead of `Parameters<typeof ...>`.

---

### High: Error Handling

#### F-07: Inconsistent error message extraction (3+ patterns)

**Files:** Various hooks and pages.

```tsx
// Pattern 1: Direct access
(activateLoan.error as any)?.response?.data?.message

// Pattern 2: Fallback chain
error?.response?.data?.message || error?.message

// Pattern 3: Toast in onError
toast.error(error?.response?.data?.message || 'Failed to...')
```

**Resolution:** Single `getErrorMessage()` utility as described in F-04.

---

#### F-08: JSON.parse without try-catch

**File:** `pages/audit/AuditLogPage.tsx` (lines 136-150)

**Problem:**

```tsx
{JSON.stringify(JSON.parse(entry.beforeState), null, 2)}
```

**Impact:** Invalid JSON crashes the component.

**Resolution:**

```tsx
function safeJsonFormat(str: string): string {
  try { return JSON.stringify(JSON.parse(str), null, 2) }
  catch { return str }
}
```

---

#### F-09: Silent failure on file download

**File:** `pages/loans/tabs/PaymentHistoryTab.tsx` (lines 45-63)

**Problem:** Catch block swallows error with no user feedback.

**Resolution:** Add `toast.error('Failed to download proof')` in catch.

---

#### F-10: Console.error in production code

**File:** `hooks/useInvestors.ts` (line 43)

```tsx
console.error('Create investor error:', error?.response?.status, error?.response?.data ?? error?.message)
```

**Resolution:** Remove console.error; rely on toast messages and error monitoring tools.

---

### Medium: React Patterns

#### F-11: Inline function creation in list renders

**File:** `pages/loans/LoanListPage.tsx` (lines 164-181)

**Problem:** `getRowActions(loan)` creates new function instances on every render.

**Resolution:** Extract to `useCallback` or memoize row action builders.

---

#### F-12: Formatting functions passed as props through multiple levels

**File:** `pages/loans/LoanDetailPage.tsx` (lines 650-657)

```tsx
<ScheduleTab fmtCurrency={fmtCurrency} fmtDate={fmtDate} />
```

**Resolution:** Move to shared `lib/format.ts` and import directly in child components.

---

#### F-13: Complex IIFE patterns in JSX

**File:** `pages/loans/LoanDetailPage.tsx` (line 293)

```tsx
{isFieldVisible('loans', 'principalAmount') && isActive && nextPayment && (() => {
  const expected = parseFloat(String(nextPayment.expectedAmount)) || 0
  // ... complex logic
})()}
```

**Resolution:** Extract to a named component like `<NextPaymentCard />`.

---

#### F-14: Missing React.memo for static list item components

**File:** `components/common/BulkActionsBar.tsx`

**Resolution:** Wrap mapped child components in `React.memo` where props are stable.

---

#### F-15: Missing loading states inside modals

**File:** `components/investors/ImportInvestorsModal.tsx`

**Problem:** File input not disabled during upload, allowing duplicate submissions.

**Resolution:** Disable all form inputs when mutation is pending.

---

### Medium: State Management

#### F-16: Separate queries for investor status counts

**File:** `pages/investors/InvestorListPage.tsx` (lines 131-133)

```tsx
const { data: activeData } = useInvestors({ page: 0, size: 1, status: 'ACTIVE' })
const { data: suspendedData } = useInvestors({ page: 0, size: 1, status: 'SUSPENDED' })
const { data: disabledData } = useInvestors({ page: 0, size: 1, status: 'DISABLED' })
```

**Impact:** 3 unnecessary API calls.

**Resolution:** Create a dedicated `GET /investors/status-counts` endpoint (like loans already has) and a `useInvestorStatusCounts()` hook.

---

#### F-17: Stale closures in mutation callbacks

**File:** `pages/loans/LoanDetailPage.tsx` (line 687)

**Problem:** Callbacks reference outer-scope variables without explicit dependencies.

**Resolution:** Use `useCallback` with proper dependency arrays.

---

#### F-18: Missing query invalidation for dependent data

**Problem:** After creating a loan, dashboard queries are invalidated but investor detail (which shows loan count) is not.

**Resolution:** Audit all mutations and ensure related query keys are invalidated.

---

### Medium: Code Duplication

#### F-19: Duplicate formatting functions across files

**Files:** `LoanDetailPage.tsx`, `PaymentHistoryTab.tsx`, `LoanListPage.tsx`

**Problem:** `fmtDate()`, `fmtCurrency()` defined independently in multiple files.

**Resolution:** Consolidate into `lib/format.ts`.

```typescript
// lib/format.ts
export function formatCurrency(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount)
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString()
}
```

---

#### F-20: Duplicate status badge rendering logic

**Files:** Multiple pages render status badges with the same color-mapping pattern.

**Resolution:** Create a reusable `<StatusBadge status={status} />` component.

---

### Medium: Accessibility

#### F-21: Missing aria-labels on icon-only buttons

**File:** `pages/loans/LoanListPage.tsx`

**Problem:** Icon buttons have only visual tooltips, no aria-labels.

**Resolution:** Add `aria-label` prop matching the tooltip text.

---

#### F-22: Clickable table rows not keyboard accessible

**File:** `pages/audit/AuditLogPage.tsx` (lines 101-123)

**Problem:** `<tr onClick={...}>` with no `role="button"`, `tabIndex`, or keyboard handler.

**Resolution:**

```tsx
<tr
  role="button"
  tabIndex={0}
  onClick={() => toggle(entry.id)}
  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggle(entry.id) }}
>
```

---

#### F-23: Form inputs missing associated labels

**File:** `pages/settings/ExchangeRatesPage.tsx` (lines 86-112)

**Problem:** Inputs use placeholder text as the only label.

**Resolution:** Add `<label htmlFor="...">` elements, even if visually hidden.

---

### Low: Performance

#### F-24: No code splitting for route pages

**Problem:** All page components loaded upfront in the bundle.

**Resolution:** Use `React.lazy()` for all page-level routes.

```tsx
const LoanListPage = lazy(() => import('@/pages/loans/LoanListPage'))
const InvestorListPage = lazy(() => import('@/pages/investors/InvestorListPage'))
```

---

#### F-25: Heavy modals not lazy-loaded

**File:** `pages/investors/InvestorListPage.tsx`

**Problem:** ImportInvestorsModal loaded eagerly even though rarely used.

**Resolution:** `const ImportInvestorsModal = lazy(() => import('@/components/investors/ImportInvestorsModal'))`

---

#### F-26: Date calculations on every render in loan list

**File:** `pages/loans/LoanListPage.tsx` (lines 382-475)

**Problem:** `computeDaysToMaturity()` called per row on every render.

**Resolution:** Wrap mapped items in `useMemo` or extract to a memoized `<LoanRow />` component.

---

#### F-27: Missing form update throttling for loan preview

**File:** `pages/loans/CreateLoanPage.tsx` (lines 114-130)

**Problem:** Preview recalculates on every keystroke for numeric fields.

**Resolution:** Debounce the preview calculation with `useDeferredValue` or a debounce utility.

---

### High: Business Logic

#### B-26: Dashboard overdue metrics ignore PENDING entries past due date

**File:** `service/DashboardService.kt`

**Problem:** Overdue repayment queries only matched `status IN (OVERDUE, PARTIAL)`, but the `NotificationScheduler` cron job that flips PENDING → OVERDUE runs once daily. Between the due date passing and the cron executing, entries are missed.

```kotlin
// Before
val overdueStatuses = listOf(RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
```

**Impact:** Dashboard shows 0 overdue repayments and $0 overdue amount for newly past-due entries until the cron job runs.

**Resolution:** Include PENDING in overdue queries and rely on date-based filtering (`dueDate < today`) rather than solely on status.

```kotlin
// Fixed
val overdueStatuses = listOf(RepaymentStatus.PENDING, RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
```

---

#### B-27: Overdue amount sums `outstandingBalance` instead of per-period unpaid amount

**File:** `service/DashboardService.kt`

**Problem:** `outstandingBalance` is a running total of the remaining loan balance (decreasing over time), not the per-period amount due. Summing it across periods massively inflates the overdue figure.

```kotlin
// Before — inflated sum (e.g. 161,673 instead of ~26,945)
sumOutstandingByTenantIdAndStatusInAndDueDateBefore(tenantId, statuses, today)
```

**Impact:** Overdue amount metric displayed 6x the actual value, misleading owners.

**Resolution:** Sum `expectedAmount - actualAmountPaid` per period instead.

```kotlin
// Fixed
sumUnpaidAmountByTenantIdAndStatusInAndDueDateBefore(tenantId, statuses, today)
```

New repository query:

```kotlin
@Query("SELECT COALESCE(SUM(r.expectedAmount - COALESCE(r.actualAmountPaid, 0)), 0) FROM RepaymentSchedule r WHERE r.tenantId = :tenantId AND r.status IN :statuses AND r.dueDate < :date")
fun sumUnpaidAmountByTenantIdAndStatusInAndDueDateBefore(...)
```

---

#### B-28: Collection rate metric requires payments before activating

**File:** `service/DashboardService.kt`

**Problem:** The `activated` flag for collection rate was gated on `totalCollected > BigDecimal.ZERO`, meaning the metric showed "not yet activated" even when overdue entries existed and the rate should be 0%.

```kotlin
// Before
activated = totalCollected > BigDecimal.ZERO
```

**Impact:** Collection rate metric invisible to owners until first payment recorded, despite being useful at 0%.

**Resolution:** Activate whenever due entries exist.

```kotlin
// Fixed
activated = true
```

---

#### B-29: Diversification score hardcoded to 100% for single investor

**File:** `service/DashboardService.kt`

**Problem:** A single investor means 100% concentration risk, but the code returned 100% (maximum diversification).

```kotlin
// Before
val diversificationScore = if (investorCount <= 1) 100.0 else { ... }
```

**Impact:** Portfolio health score misleadingly high with undiversified portfolio.

**Resolution:** Use linear scale based on max exposure percentage (100% exposure → 0% score, ≤25% → 100%).

```kotlin
// Fixed
val diversificationScore = if (investorCount == 0) 0.0 else {
    val maxExposure = investorShares.maxOrNull()!!
    ((1.0 - maxExposure) / 0.75 * 100.0).coerceIn(0.0, 100.0)
}
```

---

#### B-30: `requireFullInvestorVisibility` blocks document endpoints unnecessarily

**File:** `controller/DocumentController.kt`

**Problem:** All 4 loan document endpoints (upload, list, download, delete) called `requireFullInvestorVisibility()`, which demanded "full" investor field visibility even though documents are loan-scoped, not investor-scoped.

**Impact:** Staff with document permissions but restricted investor visibility got 403 on document operations.

**Resolution:** Remove `requireFullInvestorVisibility()` from document endpoints. Document access is governed by the existing `documents` entity permission checks.

---

### High: Performance

#### B-31: Dashboard service runs 15+ sequential database queries on login

**File:** `service/DashboardService.kt`

**Problem:** Admin and staff dashboard endpoints execute 15+ individual repository calls sequentially — status counts, overdue sums, collection amounts, health score components, etc.

**Impact:** ~200-400ms per dashboard load, which is the primary bottleneck on login latency.

**Resolution:** Batch related queries using a single custom `@Query` that returns multiple aggregates, or parallelize independent queries using coroutines/CompletableFuture.

```kotlin
// Option 1: Batch query
@Query("""
  SELECT
    COUNT(*) FILTER (WHERE status = 'ACTIVE'),
    COUNT(*) FILTER (WHERE status = 'OVERDUE'),
    COALESCE(SUM(expected_amount) FILTER (WHERE status IN ('PENDING','OVERDUE') AND due_date < :today), 0)
  FROM repayment_schedules WHERE tenant_id = :tenantId
""")
fun getDashboardAggregates(tenantId: UUID, today: LocalDate): Array<Any>
```

---

#### B-32: Google tokeninfo call has no timeout

**File:** `service/AuthService.kt`

**Problem:** Google OAuth token verification uses `RestTemplate` with no connect/read timeout configured.

**Impact:** If Google API is slow or unreachable, login hangs indefinitely.

**Resolution:** Configure timeouts on the RestTemplate used for Google token verification.

```kotlin
private val googleRestTemplate = RestTemplateBuilder()
    .setConnectTimeout(Duration.ofSeconds(5))
    .setReadTimeout(Duration.ofSeconds(5))
    .build()
```

---

#### B-33: Synchronous audit log write blocks login response

**File:** `service/AuditService.kt`

**Problem:** Audit log insertion runs synchronously in the request thread during login.

**Impact:** Adds ~10-20ms to every audited request, including auth endpoints.

**Resolution:** Fire audit logging asynchronously.

```kotlin
@Async
fun logAsync(tenantId: UUID, userId: UUID, action: AuditAction, ...) {
    auditLogRepository.save(AuditLog(...))
}
```

---

## Frontend Issues (continued)

### High: Environment & Auth

#### F-28: Auth bootstrap missing `VITE_API_URL` prefix

**File:** `stores/auth.store.ts`

**Problem:** The refresh token call used a bare path without the API URL prefix, causing it to hit the frontend host (Vercel) instead of the backend (Render).

```typescript
// Before — hits Vercel (404), logs user out on refresh
const response = await axios.post('/api/v1/auth/refresh', {}, { withCredentials: true })
```

**Impact:** Every page refresh logged the user out in production (Vercel deployment).

**Resolution:** Prefix with `VITE_API_URL`.

```typescript
// Fixed
const response = await axios.post(
  `${import.meta.env.VITE_API_URL || ''}/api/v1/auth/refresh`,
  {},
  { withCredentials: true }
)
```

---

### Medium: React Patterns (continued)

#### F-29: AppLayout lazy-loaded causing missing header on first navigation

**File:** `routes/index.tsx`

**Problem:** `AppLayout` was wrapped in `React.lazy()` and `<SuspenseWrapper>`, causing the Suspense fallback (spinner) to render instead of the layout shell on initial navigation after login — resulting in the mobile hamburger menu not appearing.

```tsx
// Before
const AppLayout = lazy(() => import('@/components/layout/AppLayout'))
```

**Impact:** Mobile users saw no navigation menu after login until a manual page refresh.

**Resolution:** Import AppLayout eagerly since it's needed on every authenticated route.

```tsx
// Fixed
import AppLayout from '@/components/layout/AppLayout'
```

---

#### F-30: Mobile download fails — anchor element not attached to DOM

**File:** `pages/loans/tabs/DocumentsTab.tsx`

**Problem:** Programmatic `a.click()` for file download was ignored by mobile browsers because the anchor was created in memory but never appended to the DOM.

```typescript
// Before — silent on mobile
const a = document.createElement('a')
a.href = url
a.download = fileName
a.click()
```

**Impact:** Download button did nothing on mobile devices.

**Resolution:** Append to DOM before triggering click.

```typescript
// Fixed
const a = document.createElement('a')
a.href = url
a.download = fileName
document.body.appendChild(a)
a.click()
document.body.removeChild(a)
```

---

## Priority Roadmap

### Phase 1 - Critical (Week 1)

| ID | Issue | Effort |
|----|-------|--------|
| B-01 | Fix ReportService N+1 (findAll -> findByTenantId) | Small |
| B-02 | Batch-load in TaskService.enrichTaskResponse | Medium |
| B-04 | Make cookie secure flag configurable | Small |
| B-05 | Make webhook signature verification mandatory | Small |
| B-07 | Audit tenant isolation in all services | Medium |
| B-26 | ✅ Dashboard overdue metrics ignore PENDING past-due entries | Small |
| B-27 | ✅ Overdue amount sums wrong field (outstandingBalance) | Small |
| F-28 | ✅ Auth bootstrap missing VITE_API_URL (logout on refresh) | Small |

### Phase 2 - High (Week 2-3)

| ID | Issue | Effort |
|----|-------|--------|
| F-01 | Split SettingsPage into separate files | Medium |
| F-04 | Create getErrorMessage utility, replace all `any` casts | Medium |
| F-07 | Standardize error handling across hooks | Medium |
| F-19 | Consolidate formatting functions to lib/format.ts | Small |
| B-09 | Add file upload validation | Small |
| B-11 | Add @Size constraints to all DTOs | Small |
| B-14 | Extract permission checking to AOP aspect | Medium |
| B-23 | Add missing database indexes | Small |
| B-28 | ✅ Collection rate metric requires payments before activating | Small |
| B-29 | ✅ Diversification score hardcoded 100% for 1 investor | Small |
| B-30 | ✅ requireFullInvestorVisibility blocks document endpoints | Small |
| B-31 | Dashboard service 15+ sequential queries on login | Medium |
| B-32 | Google tokeninfo call has no timeout | Small |
| B-33 | Synchronous audit log write blocks login response | Small |
| F-29 | ✅ AppLayout lazy-loaded causes missing mobile nav | Small |
| F-30 | ✅ Mobile download fails — anchor not in DOM | Small |

### Phase 3 - Medium (Week 4-5)

| ID | Issue | Effort |
|----|-------|--------|
| B-17 | Replace `!!` with safe null handling | Medium |
| B-20 | Extract magic numbers to config | Small |
| F-02 | Split TaskListPage | Medium |
| F-05 | Discriminated union modal state | Small |
| F-16 | Add investor status counts endpoint | Small |
| F-20 | Create reusable StatusBadge component | Small |
| F-21 | Add aria-labels to all icon buttons | Small |
| F-24 | Add route-level code splitting | Small |

### Phase 4 - Polish (Ongoing)

| ID | Issue | Effort |
|----|-------|--------|
| B-06 | Add rate limiting to auth endpoints | Medium |
| B-13 | Split PaymentService god class | Medium |
| F-22 | Fix keyboard accessibility on clickable rows | Small |
| F-25 | Lazy-load heavy modals | Small |
| F-27 | Debounce loan preview calculation | Small |
