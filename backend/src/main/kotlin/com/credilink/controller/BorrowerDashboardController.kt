package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.iam.AuthContext
import com.credilink.repository.*
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

// ── Response DTOs ──

data class DashboardResponse(
    val role: String,
    val userName: String,
    val summary: DashboardSummary,
    val upcomingPayments: List<UpcomingPayment>,
    val lenders: List<LenderSummary>,
    val recentPayments: List<RecentPayment>,
    val tasks: List<TaskSummary>,
    val calendarEvents: List<CalendarEvent>,
    val activityLog: List<ActivityEntry>
)

data class DashboardSummary(
    val totalOwed: BigDecimal,
    val dueThisMonth: BigDecimal,
    val overdueAmount: BigDecimal,
    val overdueCount: Int,
    val activeLoans: Int,
    val totalLenders: Int,
    val collectedThisMonth: BigDecimal,
    val pendingTasks: Int,
    val repaymentRate: Double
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

data class LenderSummary(
    val id: UUID,
    val name: String,
    val initials: String,
    val activeLoans: Int,
    val totalOutstanding: BigDecimal,
    val currency: String
)

data class RecentPayment(
    val id: UUID,
    val loanCode: String,
    val lenderName: String,
    val amount: BigDecimal,
    val currency: String,
    val paidDate: LocalDate,
    val status: String
)

data class TaskSummary(
    val id: UUID,
    val title: String,
    val dueDate: LocalDate?,
    val priority: String?,
    val status: String
)

data class CalendarEvent(
    val date: LocalDate,
    val type: String,
    val label: String,
    val amount: BigDecimal?,
    val currency: String?,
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
    private val taskRepository: TaskRepository,
    private val auditLogRepository: AuditLogRepository,
    private val userRepository: UserRepository
) {

    @GetMapping("/borrower")
    @Transactional(readOnly = true)
    fun getDashboard(
        @org.springframework.web.bind.annotation.RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<DashboardResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        val today = LocalDate.now()
        val monthStart = today.withDayOfMonth(1)
        val monthEnd = today.withDayOfMonth(today.lengthOfMonth())

        val activeStatuses = listOf(LoanStatus.ACTIVE, LoanStatus.MATURED, LoanStatus.DEFAULTED, LoanStatus.RESTRUCTURED)
        val allActiveLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, activeStatuses)
        // Filter by portfolio if header is present (cross-tenant access via portfolio membership)
        val activeLoans = if (portfolioId != null) allActiveLoans.filter { it.portfolio?.id == portfolioId } else allActiveLoans
        val totalOwed = activeLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        val activeLoanIds = activeLoans.mapNotNull { it.id }
        val allSchedules = if (activeLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(activeLoanIds)
        } else emptyList()

        val dueThisMonth = allSchedules
            .filter { it.status != RepaymentStatus.PAID && it.dueDate != null && !it.dueDate!!.isAfter(monthEnd) && !it.dueDate!!.isBefore(monthStart) }
            .sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val overdueSchedules = allSchedules.filter { it.status == RepaymentStatus.OVERDUE }
        val overdueAmount = overdueSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        // Collected this month: sum approved payments in date range instead of schedule fields
        val collectedThisMonth = BigDecimal.ZERO // TODO: query payments table for approved payments this month

        val totalScheduled = allSchedules.count { it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val totalPaid = allSchedules.count { it.status == RepaymentStatus.PAID && it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val repaymentRate = if (totalScheduled > 0) (totalPaid.toDouble() / totalScheduled * 100) else 0.0

        val upcomingPayments = allSchedules
            .filter { it.status != RepaymentStatus.PAID }
            .sortedWith(compareBy<RepaymentSchedule> { if (it.status == RepaymentStatus.OVERDUE) 0 else 1 }.thenBy { it.dueDate })
            .take(10)
            .map { s ->
                val loan = activeLoans.find { it.id == s.loan?.id }
                UpcomingPayment(s.id!!, loan?.loanCode ?: "", lenderName(loan), s.expectedAmount ?: BigDecimal.ZERO, loan?.currency ?: "USD", s.dueDate!!, s.status?.name ?: "PENDING")
            }

        // Recent payments: schedule no longer tracks paymentDate/actualAmountPaid — return empty for now
        // TODO: query payments table for recent approved payments
        val recentPayments = emptyList<RecentPayment>()

        val allLenders = lenderRepository.findByTenantId(tenantId)
        val lenders = (if (portfolioId != null) allLenders.filter { it.portfolio?.id == portfolioId } else allLenders).map { lender ->
            val name = "${lender.firstName ?: ""} ${lender.surname ?: ""}".trim()
            val lenderLoans = activeLoans.filter { it.lender?.id == lender.id }
            LenderSummary(lender.id!!, name, initials(name), lenderLoans.size, lenderLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }, lenderLoans.firstOrNull()?.currency ?: "USD")
        }

        val tasks = try {
            taskRepository.findByTenantId(tenantId, PageRequest.of(0, 20, Sort.by("dueDate")))
                .content
                .filter { it.status?.name in listOf("OPEN", "IN_PROGRESS", "PENDING") }
                .filter { portfolioId == null || it.loanId == null || activeLoans.any { loan -> loan.id == it.loanId } }
                .take(10)
                .map { TaskSummary(it.id!!, it.title ?: "", it.dueDate, it.priority?.name, it.status?.name ?: "") }
        } catch (_: Exception) { emptyList() }

        val calendarEvents = mutableListOf<CalendarEvent>()
        allSchedules.forEach { s ->
            val loan = activeLoans.find { it.id == s.loan?.id }
            if (s.dueDate != null) {
                calendarEvents.add(CalendarEvent(
                    s.dueDate!!,
                    when (s.status) { RepaymentStatus.PAID -> "PAID"; RepaymentStatus.OVERDUE -> "OVERDUE"; else -> "PAYMENT_DUE" },
                    "${loan?.loanCode ?: ""} — ${lenderName(loan)}", s.expectedAmount, loan?.currency, s.status?.name ?: "PENDING"
                ))
            }
        }
        activeLoans.forEach { loan ->
            if (loan.maturityDate != null) {
                calendarEvents.add(CalendarEvent(loan.maturityDate!!, "MATURITY", "${loan.loanCode} matures", loan.maturityAmount, loan.currency, loan.status?.name ?: ""))
            }
        }

        val activityLog = try {
            auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, PageRequest.of(0, 10))
                .content
                .map { ActivityEntry(it.createdAt.toString(), it.action?.name ?: "", it.description ?: "", it.entityType) }
        } catch (_: Exception) { emptyList() }

        return ResponseEntity.ok(ApiResponse(
            data = DashboardResponse(
                role = auth.role.ifBlank { "ADMIN" },
                userName = try {
                    val user = userRepository.findById(auth.userId).orElse(null)
                    "${user?.firstName ?: ""} ${user?.lastName ?: ""}".trim().ifBlank {
                        auth.email.substringBefore("@").replaceFirstChar { it.uppercase() }
                    }
                } catch (_: Exception) { auth.email.substringBefore("@").replaceFirstChar { it.uppercase() } },
                summary = DashboardSummary(totalOwed, dueThisMonth, overdueAmount, overdueSchedules.size,
                    activeLoans.count { it.status == LoanStatus.ACTIVE }, lenders.size, collectedThisMonth, tasks.size, repaymentRate),
                upcomingPayments = upcomingPayments, lenders = lenders, recentPayments = recentPayments,
                tasks = tasks, calendarEvents = calendarEvents.sortedBy { it.date }, activityLog = activityLog
            ), message = "Success", status = 200
        ))
    }

    private fun lenderName(loan: com.credilink.entity.Loan?) = "${loan?.lender?.firstName ?: ""} ${loan?.lender?.surname ?: ""}".trim()
    private fun initials(name: String) = name.split(" ").mapNotNull { it.firstOrNull()?.uppercase() }.joinToString("")
}
