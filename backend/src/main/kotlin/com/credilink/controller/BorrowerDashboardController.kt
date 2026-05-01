package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.LoanStatus
import com.credilink.enums.PaymentStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskStatus
import com.credilink.iam.AuthContext
import com.credilink.repository.*
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.ZoneId
import java.util.UUID

// ── Unified Dashboard Response ──
// Backend returns everything; frontend gates visibility per role via <Can>.

data class UnifiedDashboardResponse(
    val userName: String,
    val metrics: DashboardMetrics,
    val needsAttention: NeedsAttention,
    val upcoming: UpcomingSection,
    val recentActivity: List<ActivityEntry>,
    val lenders: List<LenderSummary>,
    /** Tasks + loan maturity + repayment due dates within today..today+14, plus any overdue carries. */
    val upcomingEvents: List<UpcomingEvent>
)

/**
 * Money-flow and loan-count fields are nullable so the server can stamp out values the caller
 * isn't allowed to see. Frontend treats null as "permission denied" and hides the tile entirely;
 * this keeps the protected numbers off the wire instead of relying on UI gating alone.
 */
data class DashboardMetrics(
    val totalOutstanding: BigDecimal,
    /** Sum of expected amount for active schedule rows due in the next 7 days (today..today+6). Null when caller lacks repayments visibility. */
    val dueThisWeek: BigDecimal?,
    /**
     * Outstanding scheduled amount for this calendar month — sums expected amount for rows
     * not yet PAID. Null when caller lacks repayments visibility.
     */
    val dueThisMonth: BigDecimal?,
    /** Original scheduled amount for this calendar month. Null when caller lacks repayments visibility. */
    val dueThisMonthOriginal: BigDecimal?,
    val overdueAmount: BigDecimal?,
    val overdueCount: Int?,
    val repaidThisMonth: BigDecimal,
    /** Active loans whose maturityDate falls between today and the end of the current month. Null when caller lacks loans:View List. */
    val loansMaturingThisMonth: Int?,
    val activeLoans: Int,
    val draftLoans: Int,
    val totalLoans: Int,
    val repaymentRate: Double,
    val tasks: TaskCounts,
    val pendingVerifications: Long,
    val totalLenders: Int,
    val loansAwaitingAction: Int
)

data class TaskCounts(
    val overdue: Int,
    val open: Int,
    val upcoming: Int,
    val inProgress: Int,
    val total: Int
)

data class NeedsAttention(
    val overdueRepayments: List<AttentionItem>,
    val overdueTasks: List<AttentionTask>,
    val pendingVerificationPayments: List<AttentionPayment>,
    val loansAwaitingAction: List<AttentionLoan>
)

data class AttentionItem(
    val scheduleId: UUID,
    val loanCode: String,
    val lenderName: String,
    val amount: BigDecimal,
    val currency: String,
    val dueDate: LocalDate,
    val daysOverdue: Int
)

data class AttentionTask(
    val taskId: UUID,
    val title: String,
    val dueDate: LocalDate?,
    val priority: String?,
    val category: String?,
    val daysOverdue: Int?
)

data class AttentionPayment(
    val paymentId: UUID,
    val loanCode: String,
    val lenderName: String,
    val amount: BigDecimal,
    val currency: String,
    val paymentDate: LocalDate?,
    val method: String?
)

data class AttentionLoan(
    val loanId: UUID,
    val loanCode: String,
    val lenderName: String,
    val status: String,
    val principal: BigDecimal,
    val currency: String
)

data class UpcomingSection(
    val repayments: List<UpcomingPayment>,
    val tasks: List<TaskSummary>,
    val inProgressTasks: List<TaskSummary>,
    val maturingLoans: List<MaturingLoan>
)

data class UpcomingPayment(
    val id: UUID,
    val loanCode: String,
    val lenderName: String,
    val amount: BigDecimal,
    val currency: String,
    val dueDate: LocalDate,
    val status: String
)

data class MaturingLoan(
    val loanId: UUID,
    val loanCode: String,
    val lenderName: String,
    val maturityDate: LocalDate,
    val maturityAmount: BigDecimal?,
    val currency: String,
    val daysRemaining: Int
)

data class LenderSummary(
    val id: UUID,
    val name: String,
    val initials: String,
    val activeLoans: Int,
    val totalOutstanding: BigDecimal,
    val currency: String
)

data class TaskSummary(
    val id: UUID,
    val title: String,
    val dueDate: LocalDate?,
    val priority: String?,
    val status: String,
    val category: String?
)

/**
 * Unified "what's coming up" entry — drives the dashboard's Upcoming tab. Three kinds:
 *   TASK            — assigned/role tasks, with overdue/upcoming/in-progress sub-status
 *   LOAN_MATURITY   — active loans whose maturity falls in the window
 *   REPAYMENT       — schedule rows due in the window or already overdue
 *
 * Each kind ships only when the caller has the corresponding visibility, so a STAFF user with
 * tasks-only access doesn't see loans or repayments leak through.
 */
data class UpcomingEvent(
    val date: LocalDate,
    /** TASK | LOAN_MATURITY | REPAYMENT */
    val kind: String,
    /** OVERDUE | UPCOMING | IN_PROGRESS — the visual band, derived server-side. */
    val status: String,
    val label: String,
    val taskId: UUID? = null,
    val loanId: UUID? = null,
    val scheduleId: UUID? = null,
    val amount: BigDecimal? = null,
    val currency: String? = null,
)

data class ActivityEntry(
    val timestamp: String,
    val action: String,
    val description: String,
    val entityType: String?
)

@RestController
@RequestMapping("/api/v1/dashboard")
class BorrowerDashboardController(
    private val loanRepository: LoanRepository,
    private val lenderRepository: LenderRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val taskRepository: TaskRepository,
    private val auditLogRepository: AuditLogRepository,
    private val userRepository: UserRepository,
    private val staffPermissionService: com.credilink.service.StaffPermissionService,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
) {

    companion object {
        private val ACTIVE_STATUSES = listOf(LoanStatus.ACTIVE)
        private val ACTIONABLE_STATUSES = listOf(LoanStatus.DRAFT)
        private val OPEN_TASK_STATUSES = listOf("OPEN", "IN_PROGRESS", "PENDING")
    }

    /**
     * Unified dashboard — returns all metrics. Frontend gates visibility per role.
     *
     * **Senior-level pattern**: Single read-only transaction fetches all data in
     * batch-optimised queries, preventing N+1 problems. The response is role-agnostic;
     * the frontend's `<Can>` permission gates decide what each role sees.
     * This avoids role-switching logic on the backend and keeps the API surface minimal.
     */
    @GetMapping("/borrower")
    @Transactional(readOnly = true)
    fun getDashboard(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
    ): ResponseEntity<ApiResponse<UnifiedDashboardResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        // Anchor "today" in the active portfolio's timezone so "Due today", "Overdue now",
        // and the 14-day window line up with the user's local calendar day rather than the
        // server's UTC day. Falls back to UTC for tenant-wide (no portfolio) views.
        val portfolio = portfolioId?.let { portfolioRepository.findByIdAndTenantId(it, tenantId) }
        val today = com.credilink.util.AnalyticsHelpers.todayIn(portfolio?.timezone)
        val monthStart = today.withDayOfMonth(1)
        val monthEnd = today.withDayOfMonth(today.lengthOfMonth())
        val twoWeeksOut = today.plusDays(14)

        // ── 1. Loans (batch fetch with lender JOIN) ──
        val fetchedLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, ACTIVE_STATUSES)
        val activeLoans = if (portfolioId != null) fetchedLoans.filter { it.portfolio?.id == portfolioId } else fetchedLoans
        val activeLoanIds = activeLoans.mapNotNull { it.id }

        // Also fetch actionable loans (DRAFT, PENDING_APPROVAL, AWAITING_AGREEMENT)
        val allTenantLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, ACTIONABLE_STATUSES)
        val actionableLoans = if (portfolioId != null) allTenantLoans.filter { it.portfolio?.id == portfolioId } else allTenantLoans

        // ── 2. Repayment schedules (batch) ──
        val allSchedules = if (activeLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(activeLoanIds)
        } else emptyList()

        // ── 3. Payments (batch for verified sum + pending verifications) ──
        val monthStartInstant = monthStart.atStartOfDay(ZoneId.systemDefault()).toInstant()
        val repaidThisMonth = paymentRepository.sumAmountByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.VERIFIED, monthStartInstant
        )
        val pendingVerifications = paymentRepository.countByTenantIdAndStatus(tenantId, PaymentStatus.PENDING_VERIFICATION)

        // Recent pending verification payments for needs-attention section
        val pendingPayments = paymentRepository.findByTenantIdAndStatus(
            tenantId, PaymentStatus.PENDING_VERIFICATION, PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "createdAt"))
        ).content

        // ── 4. Compute metrics ──
        // Two month-scoped sums: original (every scheduled row, even paid) and remaining (paid rows
        // excluded). The dashboard surfaces remaining as the headline with original as a sub-line,
        // so the user sees the decreasing balance and the cash-flow plan in one tile.
        val thisMonthSchedules = allSchedules.filter {
            it.dueDate != null && !it.dueDate!!.isAfter(monthEnd) && !it.dueDate!!.isBefore(monthStart)
        }
        val dueThisMonthOriginal = thisMonthSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
        val dueThisMonth = thisMonthSchedules
            .filter { it.status != RepaymentStatus.PAID }
            .sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        // Rolling 7-day window from today (today..today+6 inclusive). Locale-agnostic and reads
        // naturally as "what's coming up this week" rather than "before Sunday".
        val weekEnd = today.plusDays(6)
        val dueThisWeek = allSchedules
            .filter { it.status != RepaymentStatus.PAID && it.dueDate != null && !it.dueDate!!.isBefore(today) && !it.dueDate!!.isAfter(weekEnd) }
            .sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        // Forward-looking only — loans that already matured are overdue, not "maturing this month".
        val loansMaturingThisMonth = activeLoans.count {
            it.maturityDate != null && !it.maturityDate!!.isBefore(today) && !it.maturityDate!!.isAfter(monthEnd)
        }

        val overdueSchedules = allSchedules.filter { it.status == RepaymentStatus.OVERDUE }
        val overdueAmount = overdueSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val totalScheduled = allSchedules.count { it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val totalPaid = allSchedules.count { it.status == RepaymentStatus.PAID && it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val repaymentRate = if (totalScheduled > 0) (totalPaid.toDouble() / totalScheduled * 100) else 0.0

        // ── 5. Tasks — scoped by role ──
        // Admin/Owner sees all portfolio tasks; other roles see tasks assigned to them or their role.
        // "isAdmin" used to mean "literally has the role 'Admin'". With custom roles that's
        // meaningless — replaced with a permission check: if you can view audit logs, you're
        // trusted enough to see org-wide activity. Tenant Owners pass via hasAccess bypass.
        val isAdmin = staffPermissionService.hasAccess(auth.userId, auth.tenantId, auth.role, "auditlogs", "View")
        val userId = auth.userId
        val userRole = auth.role

        val log = org.slf4j.LoggerFactory.getLogger("Dashboard")
        log.info("Dashboard task query: isAdmin={}, role='{}', tenantId={}, portfolioId={}, activeLoanIds={}, actionableLoanIds={}",
            isAdmin, auth.role, tenantId, portfolioId, activeLoanIds.size, actionableLoans.map { it.id })

        val allTasks = try {
            if (isAdmin) {
                val raw = taskRepository.findByTenantId(tenantId, PageRequest.of(0, 50, Sort.by(Sort.Order.asc("createdAt"))))
                log.info("Admin raw tasks from DB: {} total, statuses={}", raw.content.size, raw.content.map { "${it.id}:${it.status.name}:loanId=${it.loanId}" })
                val afterStatus = raw.content.filter { it.status.name in OPEN_TASK_STATUSES }
                log.info("After status filter: {}", afterStatus.size)
                val afterPortfolio = afterStatus.filter { portfolioId == null || it.loanId == null || activeLoanIds.contains(it.loanId) || actionableLoans.any { loan -> loan.id == it.loanId } }
                log.info("After portfolio filter: {}", afterPortfolio.size)
                afterPortfolio
            } else {
                // User's own tasks
                val myTasks = taskRepository.findByAssignedToAndTenantId(userId, tenantId, PageRequest.of(0, 50, Sort.by(Sort.Order.asc("createdAt"))))
                    .content
                    .filter { it.status.name in OPEN_TASK_STATUSES }

                // Role tasks: assigned to user's role, unclaimed or claimed by me
                val roleTasks = if (userRole.isNotBlank()) {
                    taskRepository.findByAssignedRoleAndTenantId(userRole, tenantId, PageRequest.of(0, 100, Sort.by(Sort.Order.asc("createdAt"))))
                        .content
                        .filter { it.status.name in OPEN_TASK_STATUSES }
                        .filter { it.assignedTo == null || it.assignedTo == userId }
                } else emptyList()

                (myTasks + roleTasks)
                    .distinctBy { it.id }
                    .filter { portfolioId == null || it.loanId == null || activeLoanIds.contains(it.loanId) || actionableLoans.any { loan -> loan.id == it.loanId } }
                    .sortedBy { it.dueDate }
            }
        } catch (e: Exception) {
            org.slf4j.LoggerFactory.getLogger("Dashboard").error("Failed to fetch tasks", e)
            emptyList()
        }

        val overdueTaskCount = allTasks.count { it.dueDate != null && it.dueDate!!.isBefore(today) }
        val inProgressTaskCount = allTasks.count { it.status.name == "IN_PROGRESS" }
        val openTaskCount = allTasks.count { it.status.name == "OPEN" && (it.dueDate == null || !it.dueDate!!.isBefore(today)) }
        val upcomingTaskCount = allTasks.count { it.status.name == "PENDING" || (it.status.name == "OPEN" && it.dueDate != null && it.dueDate!!.isAfter(today)) }
        val taskCounts = TaskCounts(
            overdue = overdueTaskCount,
            open = openTaskCount,
            upcoming = upcomingTaskCount,
            inProgress = inProgressTaskCount,
            total = allTasks.size
        )

        // ── 6. Lenders ──
        val allLenders = lenderRepository.findByTenantId(tenantId)
        val filteredLenders = if (portfolioId != null) allLenders.filter { it.portfolio?.id == portfolioId } else allLenders
        val lenderSummaries = filteredLenders.map { lender ->
            val name = "${lender.firstName ?: ""} ${lender.surname ?: ""}".trim()
            val lenderLoans = activeLoans.filter { it.lender?.id == lender.id }
            LenderSummary(
                lender.id!!, name, initials(name), lenderLoans.size,
                lenderLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO },
                lenderLoans.firstOrNull()?.currency ?: "USD"
            )
        }

        // ── 7. Build Needs Attention ──
        val overdueRepayments = overdueSchedules
            .sortedByDescending { java.time.temporal.ChronoUnit.DAYS.between(it.dueDate, today) }
            .take(10)
            .map { s ->
                val loan = activeLoans.find { it.id == s.loan?.id }
                AttentionItem(
                    s.id!!, loan?.loanCode ?: "", lenderName(loan),
                    s.expectedAmount ?: BigDecimal.ZERO, loan?.currency ?: "USD",
                    s.dueDate!!, java.time.temporal.ChronoUnit.DAYS.between(s.dueDate, today).toInt()
                )
            }

        // Bucket assignment is mutually exclusive — each open task lands in exactly one of:
        //   overdue   → has a past dueDate
        //   inProgress → status == IN_PROGRESS and not overdue
        //   upcoming  → everything else (no due date, or due today/in the future)
        // This prevents double-counting and ensures every open task surfaces somewhere.
        val overdueTasks = allTasks
            .filter { it.dueDate != null && it.dueDate!!.isBefore(today) }
            .sortedBy { it.dueDate }
            .take(10)
            .map { t ->
                AttentionTask(
                    t.id!!, t.title ?: "", t.dueDate, t.priority.name, t.category?.name,
                    t.dueDate?.let { java.time.temporal.ChronoUnit.DAYS.between(it, today).toInt() }
                )
            }
        val overdueIds = overdueTasks.map { it.taskId }.toSet()

        val pendingVerificationItems = pendingPayments.map { p ->
            val loan = (activeLoans + actionableLoans).find { it.id == p.loanId }
            AttentionPayment(
                p.id!!, loan?.loanCode ?: "", lenderName(loan),
                p.amount ?: BigDecimal.ZERO, p.currency ?: "USD",
                p.paymentDate, p.paymentMethod?.name
            )
        }

        val loansAwaitingAction = actionableLoans.map { loan ->
            AttentionLoan(
                loan.id!!, loan.loanCode ?: "", lenderName(loan),
                loan.status.name, loan.principalAmount ?: BigDecimal.ZERO,
                loan.currency ?: "USD"
            )
        }

        // ── 8. Build Upcoming (next 14 days) ──
        val upcomingRepayments = allSchedules
            .filter { it.status != RepaymentStatus.PAID && it.status != RepaymentStatus.OVERDUE && it.dueDate != null && !it.dueDate!!.isBefore(today) && !it.dueDate!!.isAfter(twoWeeksOut) }
            .sortedBy { it.dueDate }
            .take(10)
            .map { s ->
                val loan = activeLoans.find { it.id == s.loan?.id }
                UpcomingPayment(s.id!!, loan?.loanCode ?: "", lenderName(loan), s.expectedAmount ?: BigDecimal.ZERO, loan?.currency ?: "USD", s.dueDate!!, s.status.name)
            }

        val inProgressTasks = allTasks
            .filter { it.status.name == "IN_PROGRESS" && it.id !in overdueIds }
            .sortedBy { it.dueDate }  // null dueDates sort last
            .take(10)
            .map { TaskSummary(it.id!!, it.title ?: "", it.dueDate, it.priority.name, it.status.name, it.category?.name) }
        val inProgressIds = inProgressTasks.map { it.id }.toSet()

        // Upcoming = everything still open that isn't overdue or in-progress.
        // Includes OPEN tasks with no due date and OPEN tasks scheduled beyond two weeks.
        val upcomingTasks = allTasks
            .filter { it.id !in overdueIds && it.id !in inProgressIds }
            .sortedWith(compareBy(nullsLast()) { it.dueDate })
            .take(10)
            .map { TaskSummary(it.id!!, it.title ?: "", it.dueDate, it.priority.name, it.status.name, it.category?.name) }

        val maturingLoans = activeLoans
            .filter { it.maturityDate != null && !it.maturityDate!!.isBefore(today) && !it.maturityDate!!.isAfter(twoWeeksOut) }
            .sortedBy { it.maturityDate }
            .map { loan ->
                MaturingLoan(
                    loan.id!!, loan.loanCode ?: "", lenderName(loan),
                    loan.maturityDate!!, loan.maturityAmount, loan.currency ?: "USD",
                    java.time.temporal.ChronoUnit.DAYS.between(today, loan.maturityDate).toInt()
                )
            }

        // ── 9. Upcoming events ─────────────────────────────────────────────────────
        // Window: today..today+14, plus any outstanding overdue items (kept on their own date,
        // not pinned to today — confused users in the old calendar). Kinds are permission-gated.
        val windowEnd = today.plusDays(14)
        val upcomingEvents = mutableListOf<UpcomingEvent>()

        // Tasks — same scoping as dashboard task list. Active leaf tasks only; CANCELLED and
        // COMPLETED dropped because they're not actionable from a "what's coming up" view.
        val taskWindowStatuses = listOf("OPEN", "IN_PROGRESS", "PENDING")
        val timelineTasks = try {
            if (isAdmin) {
                taskRepository.findByTenantId(tenantId, PageRequest.of(0, 200, Sort.by(Sort.Order.asc("dueDate"))))
                    .content
                    .filter { it.dueDate != null && it.status.name in taskWindowStatuses }
                    .filter { portfolioId == null || it.loanId == null || activeLoanIds.contains(it.loanId) || actionableLoans.any { loan -> loan.id == it.loanId } }
            } else {
                val myCalTasks = taskRepository.findByAssignedToAndTenantId(userId, tenantId, PageRequest.of(0, 200, Sort.by(Sort.Order.asc("dueDate"))))
                    .content.filter { it.dueDate != null && it.status.name in taskWindowStatuses }
                val roleCalTasks = if (userRole.isNotBlank()) {
                    taskRepository.findByAssignedRoleAndTenantId(userRole, tenantId, PageRequest.of(0, 200, Sort.by(Sort.Order.asc("dueDate"))))
                        .content
                        .filter { it.dueDate != null && it.status.name in taskWindowStatuses }
                        .filter { it.assignedTo == null || it.assignedTo == userId }
                } else emptyList()
                (myCalTasks + roleCalTasks)
                    .distinctBy { it.id }
                    .filter { portfolioId == null || it.loanId == null || activeLoanIds.contains(it.loanId) || actionableLoans.any { loan -> loan.id == it.loanId } }
            }
        } catch (_: Exception) { emptyList() }

        timelineTasks.forEach { t ->
            val dueDate = t.dueDate!!
            val isOverdue = dueDate.isBefore(today)
            // Cap upcoming tasks at the window edge; overdue always carry through.
            if (!isOverdue && dueDate.isAfter(windowEnd)) return@forEach
            val status = when {
                isOverdue -> "OVERDUE"
                t.status.name == "IN_PROGRESS" -> "IN_PROGRESS"
                else -> "UPCOMING"
            }
            upcomingEvents.add(UpcomingEvent(dueDate, "TASK", status, t.title ?: "", taskId = t.id))
        }

        // Loan maturity — gated on loans:View List. Surfaces both maturities falling in the
        // window and any active loans whose maturity has already passed (a flag worth seeing).
        val canSeeLoans = staffPermissionService.hasAccess(auth.userId, tenantId, auth.role, "loans", "View List")
        if (canSeeLoans) {
            activeLoans.forEach { loan ->
                val maturity = loan.maturityDate ?: return@forEach
                val isOverdue = maturity.isBefore(today)
                if (!isOverdue && maturity.isAfter(windowEnd)) return@forEach
                val status = if (isOverdue) "OVERDUE" else "UPCOMING"
                val label = "Loan ${loan.loanCode ?: ""} matures".trim()
                upcomingEvents.add(UpcomingEvent(maturity, "LOAN_MATURITY", status, label, loanId = loan.id))
            }
        }

        // Repayment due dates — gated on repayments:View Schedule (or payments:View as a fallback,
        // mirroring the KpiStrip's gating so a payment-recorder sees what's coming up).
        val canSeeRepayments = staffPermissionService.hasAccess(auth.userId, tenantId, auth.role, "repayments", "View Schedule") ||
            staffPermissionService.hasAccess(auth.userId, tenantId, auth.role, "payments", "View")
        if (canSeeRepayments) {
            allSchedules.forEach { sched ->
                val due = sched.dueDate ?: return@forEach
                if (sched.status == RepaymentStatus.PAID) return@forEach
                val isOverdue = sched.status == RepaymentStatus.OVERDUE || due.isBefore(today)
                if (!isOverdue && due.isAfter(windowEnd)) return@forEach
                val status = if (isOverdue) "OVERDUE" else "UPCOMING"
                val loan = sched.loan
                val label = "Loan ${loan?.loanCode ?: ""} payment".trim()
                upcomingEvents.add(UpcomingEvent(
                    date = due,
                    kind = "REPAYMENT",
                    status = status,
                    label = label,
                    loanId = loan?.id,
                    scheduleId = sched.id,
                    amount = sched.expectedAmount,
                    currency = loan?.currency,
                ))
            }
        }

        // ── 10. Recent activity — caller's own actions only. Org-wide browsing belongs on the
        // dedicated audit-log page; the dashboard preview is intentionally personal so it lines
        // up with the rest of the page (your portfolio, your tasks, your work).
        val activityLog = try {
            auditLogRepository.findByTenantIdAndUserIdOrderByCreatedAtDesc(tenantId, userId, PageRequest.of(0, 15))
                .content
                .map { ActivityEntry(it.createdAt.toString(), it.action?.name ?: "", it.description ?: "", it.entityType) }
        } catch (_: Exception) { emptyList() }

        // ── 11. User name ──
        val userName = try {
            val user = userRepository.findById(auth.userId).orElse(null)
            "${user?.firstName ?: ""} ${user?.lastName ?: ""}".trim().ifBlank {
                auth.email.substringBefore("@").replaceFirstChar { it.uppercase() }
            }
        } catch (_: Exception) { auth.email.substringBefore("@").replaceFirstChar { it.uppercase() } }

        // Per-bucket permission gates. Mirror the frontend's KpiStrip logic so what reaches the
        // wire matches what the user would have been allowed to see anyway — closes the
        // dev-tools data-leak where hidden tiles still shipped their values to the browser.
        val canViewRepayments = staffPermissionService.hasAccess(auth.userId, tenantId, auth.role, "repayments", "View Schedule") ||
            staffPermissionService.hasAccess(auth.userId, tenantId, auth.role, "payments", "View")
        val canViewLoanList = staffPermissionService.hasAccess(auth.userId, tenantId, auth.role, "loans", "View List")

        return ResponseEntity.ok(ApiResponse(
            data = UnifiedDashboardResponse(
                userName = userName,
                metrics = DashboardMetrics(
                    totalOutstanding = activeLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO },
                    dueThisWeek = dueThisWeek.takeIf { canViewRepayments },
                    dueThisMonth = dueThisMonth.takeIf { canViewRepayments },
                    dueThisMonthOriginal = dueThisMonthOriginal.takeIf { canViewRepayments },
                    overdueAmount = overdueAmount.takeIf { canViewRepayments },
                    overdueCount = overdueSchedules.size.takeIf { canViewRepayments },
                    repaidThisMonth = repaidThisMonth,
                    loansMaturingThisMonth = loansMaturingThisMonth.takeIf { canViewLoanList },
                    activeLoans = activeLoans.count { it.status == LoanStatus.ACTIVE },
                    draftLoans = actionableLoans.count { it.status == LoanStatus.DRAFT },
                    totalLoans = activeLoans.size + actionableLoans.size,
                    repaymentRate = repaymentRate.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble(),
                    tasks = taskCounts,
                    pendingVerifications = pendingVerifications,
                    totalLenders = filteredLenders.size,
                    loansAwaitingAction = actionableLoans.size
                ),
                needsAttention = NeedsAttention(
                    overdueRepayments = overdueRepayments,
                    overdueTasks = overdueTasks,
                    pendingVerificationPayments = pendingVerificationItems,
                    loansAwaitingAction = loansAwaitingAction
                ),
                upcoming = UpcomingSection(
                    repayments = upcomingRepayments,
                    tasks = upcomingTasks,
                    inProgressTasks = inProgressTasks,
                    maturingLoans = maturingLoans
                ),
                recentActivity = activityLog,
                lenders = lenderSummaries,
                upcomingEvents = upcomingEvents.sortedWith(compareBy({ it.date }, { it.kind }))
            ),
            message = "Success", status = 200
        ))
    }

    private fun lenderName(loan: com.credilink.entity.Loan?) = "${loan?.lender?.firstName ?: ""} ${loan?.lender?.surname ?: ""}".trim()
    private fun initials(name: String) = name.split(" ").mapNotNull { it.firstOrNull()?.uppercase() }.joinToString("")
}
