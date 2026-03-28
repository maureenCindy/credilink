package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.iam.AuthContext
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.RepaymentScheduleRepository
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

data class BorrowerDashboardResponse(
    val summary: DashboardSummary,
    val upcomingPayments: List<UpcomingPayment>,
    val lenders: List<LenderSummary>,
    val userName: String
)

data class DashboardSummary(
    val totalOwed: BigDecimal,
    val dueThisMonth: BigDecimal,
    val overdueAmount: BigDecimal,
    val overdueCount: Int,
    val activeLoans: Int,
    val totalLenders: Int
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
    val activeLoans: Int,
    val totalOutstanding: BigDecimal,
    val currency: String
)

@RestController
@RequestMapping("/api/v1/dashboard")
class BorrowerDashboardController(
    private val loanRepository: LoanRepository,
    private val lenderRepository: LenderRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository
) {

    @GetMapping("/borrower")
    @Transactional(readOnly = true)
    fun getBorrowerDashboard(): ResponseEntity<ApiResponse<BorrowerDashboardResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        val today = LocalDate.now()
        val monthEnd = today.withDayOfMonth(today.lengthOfMonth())

        // Active loans
        val activeStatuses = listOf(LoanStatus.ACTIVE, LoanStatus.MATURED, LoanStatus.DEFAULTED, LoanStatus.RESTRUCTURED)
        val activeLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, activeStatuses)

        // Total owed = sum of outstanding principal on active loans
        val totalOwed = activeLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        // Repayment schedules for active loans
        val activeLoanIds = activeLoans.mapNotNull { it.id }
        val allSchedules = if (activeLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(activeLoanIds)
        } else emptyList()

        // Due this month
        val dueThisMonth = allSchedules
            .filter { it.status != RepaymentStatus.PAID && it.dueDate != null && !it.dueDate!!.isAfter(monthEnd) && !it.dueDate!!.isBefore(today.withDayOfMonth(1)) }
            .sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        // Overdue
        val overdueSchedules = allSchedules.filter { it.status == RepaymentStatus.OVERDUE }
        val overdueAmount = overdueSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        // Upcoming payments (overdue first, then pending, limit 10)
        val upcomingPayments = allSchedules
            .filter { it.status != RepaymentStatus.PAID }
            .sortedWith(compareBy<com.credilink.entity.RepaymentSchedule> {
                when (it.status) {
                    RepaymentStatus.OVERDUE -> 0
                    RepaymentStatus.PARTIAL -> 1
                    else -> 2
                }
            }.thenBy { it.dueDate })
            .take(10)
            .map { schedule ->
                val loan = activeLoans.find { it.id == schedule.loan?.id }
                UpcomingPayment(
                    id = schedule.id!!,
                    loanCode = loan?.loanCode ?: "",
                    lenderName = "${loan?.lender?.firstName ?: ""} ${loan?.lender?.surname ?: ""}".trim(),
                    amount = schedule.expectedAmount ?: BigDecimal.ZERO,
                    currency = loan?.currency ?: "USD",
                    dueDate = schedule.dueDate!!,
                    status = schedule.status?.name ?: "PENDING"
                )
            }

        // Lender summaries
        val lenders = lenderRepository.findByTenantId(tenantId)
        val lenderSummaries = lenders.map { lender ->
            val lenderLoans = activeLoans.filter { it.lender?.id == lender.id }
            LenderSummary(
                id = lender.id!!,
                name = "${lender.firstName ?: ""} ${lender.surname ?: ""}".trim(),
                activeLoans = lenderLoans.size,
                totalOutstanding = lenderLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO },
                currency = lenderLoans.firstOrNull()?.currency ?: "USD"
            )
        }

        val dashboard = BorrowerDashboardResponse(
            summary = DashboardSummary(
                totalOwed = totalOwed,
                dueThisMonth = dueThisMonth,
                overdueAmount = overdueAmount,
                overdueCount = overdueSchedules.size,
                activeLoans = activeLoans.count { it.status == LoanStatus.ACTIVE },
                totalLenders = lenders.size
            ),
            upcomingPayments = upcomingPayments,
            lenders = lenderSummaries,
            userName = auth.email.substringBefore("@").replaceFirstChar { it.uppercase() }
        )

        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }
}
