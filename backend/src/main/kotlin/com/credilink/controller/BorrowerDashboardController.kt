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
    /** Whether the caller may toggle Recent Activity to org-wide. Only admins/owners can. */
    val canViewAllActivity: Boolean,
    val lenders: List<LenderSummary>,
    val calendarEvents: List<CalendarEvent>
)

data class DashboardMetrics(
    val totalOutstanding: BigDecimal,
    /** Sum of expected amount for active schedule rows due in the next 7 days (today..today+6). */
    val dueThisWeek: BigDecimal,
    /**
     * Outstanding scheduled amount for this calendar month — sums expected amount for rows
     * not yet PAID. Decreases over the month as rows settle, giving the dashboard tile a
     * "remaining balance" feel. Note: partial payments are still counted in full until the
     * row's status flips to PAID; see dueThisMonthOriginal for the original plan.
     */
    val dueThisMonth: BigDecimal,
    /** Original scheduled amount for this calendar month (includes already-PAID rows). The dashboard surfaces this beneath dueThisMonth so the user can see both the remaining and the original cash-flow plan. */
    val dueThisMonthOriginal: BigDecimal,
    val overdueAmount: BigDecimal,
    val overdueCount: Int,
    val repaidThisMonth: BigDecimal,
    /** Active loans whose maturityDate falls between today and the end of the current month. */
    val loansMaturingThisMonth: Int,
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

data class CalendarEvent(
    val date: LocalDate,
    val type: String,
    val label: String,
    val taskId: UUID?,
    val status: String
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
        /**
         * "mine" (default) → only the caller's own audit entries.
         * "all" → org-wide; silently downgraded to "mine" when the caller isn't admin/owner so
         * non-privileged callers can't surface team activity by guessing the param.
         */
        @RequestParam(required = false, defaultValue = "mine") activityScope: String,
    ): ResponseEntity<ApiResponse<UnifiedDashboardResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        val today = LocalDate.now()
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

        // ── 9. Calendar events (task-based — every workflow action is a task) ──
        // ── 9. Calendar events (task-based, same scoping as dashboard tasks) ──
        val calendarEvents = mutableListOf<CalendarEvent>()
        val calendarTasks = try {
            if (isAdmin) {
                // Admin/Owner: all portfolio tasks with due dates
                taskRepository.findByTenantId(tenantId, PageRequest.of(0, 200, Sort.by(Sort.Order.asc("createdAt"))))
                    .content
                    .filter { it.dueDate != null }
                    .filter { portfolioId == null || it.loanId == null || activeLoanIds.contains(it.loanId) || actionableLoans.any { loan -> loan.id == it.loanId } }
            } else {
                // Other roles: tasks assigned to user + tasks assigned to their role (unclaimed or claimed by me)
                val myCalTasks = taskRepository.findByAssignedToAndTenantId(userId, tenantId, PageRequest.of(0, 200, Sort.by(Sort.Order.asc("createdAt"))))
                    .content.filter { it.dueDate != null }
                val roleCalTasks = if (userRole.isNotBlank()) {
                    taskRepository.findByAssignedRoleAndTenantId(userRole, tenantId, PageRequest.of(0, 200, Sort.by(Sort.Order.asc("createdAt"))))
                        .content
                        .filter { it.dueDate != null }
                        .filter { it.assignedTo == null || it.assignedTo == userId }
                } else emptyList()
                (myCalTasks + roleCalTasks)
                    .distinctBy { it.id }
                    .filter { portfolioId == null || it.loanId == null || activeLoanIds.contains(it.loanId) || actionableLoans.any { loan -> loan.id == it.loanId } }
            }
        } catch (_: Exception) { emptyList() }

        calendarTasks.forEach { t ->
            val dueDate = t.dueDate!!
            val isOverdue = t.status.name in listOf("OPEN", "IN_PROGRESS", "PENDING") && dueDate.isBefore(today)
            val type = when {
                isOverdue -> "OVERDUE"
                t.status.name == "COMPLETED" -> "COMPLETED"
                t.status.name == "IN_PROGRESS" -> "IN_PROGRESS"
                t.status.name == "CANCELLED" -> "CANCELLED"
                dueDate.isEqual(today) || dueDate.isAfter(today) -> "UPCOMING"
                else -> "OPEN"
            }
            calendarEvents.add(CalendarEvent(dueDate, type, t.title ?: "", t.id, t.status.name))
            // Pin overdue tasks to today
            if (isOverdue) {
                calendarEvents.add(CalendarEvent(today, "OVERDUE", t.title ?: "", t.id, t.status.name))
            }
        }

        // ── 10. Recent activity — defaults to caller's own actions; admins/owners may opt into
        // org-wide via ?activityScope=all. Anyone else asking for "all" is silently scoped down.
        val showAll = activityScope.equals("all", ignoreCase = true) && isAdmin
        val activityLog = try {
            val activityPage = if (showAll) {
                auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, PageRequest.of(0, 15))
            } else {
                auditLogRepository.findByTenantIdAndUserIdOrderByCreatedAtDesc(tenantId, userId, PageRequest.of(0, 15))
            }
            activityPage.content
                .map { ActivityEntry(it.createdAt.toString(), it.action?.name ?: "", it.description ?: "", it.entityType) }
        } catch (_: Exception) { emptyList() }

        // ── 11. User name ──
        val userName = try {
            val user = userRepository.findById(auth.userId).orElse(null)
            "${user?.firstName ?: ""} ${user?.lastName ?: ""}".trim().ifBlank {
                auth.email.substringBefore("@").replaceFirstChar { it.uppercase() }
            }
        } catch (_: Exception) { auth.email.substringBefore("@").replaceFirstChar { it.uppercase() } }

        return ResponseEntity.ok(ApiResponse(
            data = UnifiedDashboardResponse(
                userName = userName,
                metrics = DashboardMetrics(
                    totalOutstanding = activeLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO },
                    dueThisWeek = dueThisWeek,
                    dueThisMonth = dueThisMonth,
                    dueThisMonthOriginal = dueThisMonthOriginal,
                    overdueAmount = overdueAmount,
                    overdueCount = overdueSchedules.size,
                    repaidThisMonth = repaidThisMonth,
                    loansMaturingThisMonth = loansMaturingThisMonth,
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
                canViewAllActivity = isAdmin,
                lenders = lenderSummaries,
                calendarEvents = calendarEvents.sortedBy { it.date }
            ),
            message = "Success", status = 200
        ))
    }

    private fun lenderName(loan: com.credilink.entity.Loan?) = "${loan?.lender?.firstName ?: ""} ${loan?.lender?.surname ?: ""}".trim()
    private fun initials(name: String) = name.split(" ").mapNotNull { it.firstOrNull()?.uppercase() }.joinToString("")
}
