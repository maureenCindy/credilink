package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.entity.Loan
import com.credilink.entity.Payment
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.LoanStatus
import com.credilink.enums.PaymentStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.iam.AuthContext
import com.credilink.repository.*
import org.springframework.data.domain.PageRequest
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.*
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID

// ── Response DTOs ──

data class AnalyticsResponse(
    val overview: OverviewTab,
    val costExposure: CostExposureTab,
    val performance: PerformanceTab
)

// ── Tab 1: Overview ──

data class OverviewTab(
    val atAGlance: AtAGlanceMetrics,
    val periodTrend: List<PeriodTrendEntry>,
    val obligationsByLender: List<LenderObligation>,
    val maturityTimeline: List<MaturityEntry>
)

data class AtAGlanceMetrics(
    val totalObligations: BigDecimal,
    val thisPeriodDue: BigDecimal,
    val paidThisPeriod: BigDecimal,
    val overdue: BigDecimal,
    val overdueCount: Int,
    val nextPeriodDue: BigDecimal,
    val onTrackRate: Double,
    val periodLabel: String,
    val nextPeriodLabel: String
)

data class PeriodTrendEntry(
    val label: String,
    val due: BigDecimal,
    val paid: BigDecimal,
    val periodStart: String,
    val periodEnd: String
)

data class LenderObligation(
    val lenderName: String,
    val lenderCode: String,
    val outstanding: BigDecimal,
    val currency: String,
    val activeLoans: Int,
    val percentage: Double
)

data class MaturityEntry(
    val loanCode: String,
    val lenderName: String,
    val maturityDate: String,
    val maturityAmount: BigDecimal?,
    val currency: String,
    val daysRemaining: Int
)

// ── Tab 2: Cost & Exposure ──

data class CostExposureTab(
    val summary: CostSummary,
    val loanCosts: List<LoanCostRow>,
    val lenderExposure: List<LenderExposureRow>
)

data class CostSummary(
    val totalInterestCost: BigDecimal,
    val avgEffectiveRate: Double,
    val mostExpensiveLoan: String?,
    val mostExpensiveRate: BigDecimal?,
    val cheapestLoan: String?,
    val cheapestRate: BigDecimal?
)

data class LoanCostRow(
    val loanCode: String,
    val lenderName: String,
    val currency: String,
    val principal: BigDecimal,
    val interestRate: BigDecimal,
    val totalInterest: BigDecimal,
    val monthlyRepayment: BigDecimal?,
    val totalCost: BigDecimal,
    val remainingPeriods: Int,
    val interestModel: String?
)

data class LenderExposureRow(
    val lenderName: String,
    val lenderCode: String,
    val currency: String,
    val totalPrincipal: BigDecimal,
    val totalInterest: BigDecimal,
    val avgRate: Double,
    val loanCount: Int,
    val exposurePercent: Double,
    val avgRemainingMonths: Int
)

// ── Tab 3: Performance ──

data class PerformanceTab(
    val onTrackRate: Double,
    val onTimeStreak: Int,
    val avgDaysToPay: Double?,
    val totalScheduled: Int,
    val totalPaidOnTime: Int,
    val totalOverdue: Int,
    val periodScorecard: List<PeriodScore>,
    val lenderPerformance: List<LenderPerformanceRow>
)

data class PeriodScore(
    val label: String,
    val due: Int,
    val paidOnTime: Int,
    val overdue: Int,
    val rating: String // GREEN, AMBER, RED
)

data class LenderPerformanceRow(
    val lenderName: String,
    val lenderCode: String,
    val totalScheduled: Int,
    val paidOnTime: Int,
    val onTimeRate: Double,
    val avgDaysToPay: Double?
)

@RestController
@RequestMapping("/api/v1/analytics")
class AnalyticsController(
    private val loanRepository: LoanRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val lenderRepository: LenderRepository,
    private val taskRepository: com.credilink.repository.TaskRepository,
    private val userRepository: com.credilink.repository.UserRepository,
) {

    companion object {
        private val ACTIVE_STATUSES = listOf(LoanStatus.ACTIVE)
    }

    @GetMapping
    @Transactional(readOnly = true)
    fun getAnalytics(
        @RequestParam(defaultValue = "MONTHLY") period: String,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<AnalyticsResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        val today = LocalDate.now()

        // ── Shared data fetch (single batch for all tabs) ──
        val fetchedLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, ACTIVE_STATUSES)
        val activeLoans = if (portfolioId != null) fetchedLoans.filter { it.portfolio?.id == portfolioId } else fetchedLoans
        val activeLoanIds = activeLoans.mapNotNull { it.id }

        val allSchedules = if (activeLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(activeLoanIds)
        } else emptyList()

        val allPayments = if (activeLoanIds.isNotEmpty()) {
            paymentRepository.findByLoanIdIn(activeLoanIds).filter { it.status == PaymentStatus.VERIFIED }
        } else emptyList()

        // ── Build all three tabs ──
        val overview = buildOverview(today, period, activeLoans, allSchedules, allPayments)
        val costExposure = buildCostExposure(today, activeLoans, allSchedules)
        val performance = buildPerformance(today, period, activeLoans, allSchedules, allPayments)

        return ResponseEntity.ok(ApiResponse(
            data = AnalyticsResponse(overview, costExposure, performance),
            message = "Success", status = 200
        ))
    }

    // ══════════════════════════════════════════════════════════════
    // Tab 1: Overview
    // ══════════════════════════════════════════════════════════════

    private fun buildOverview(
        today: LocalDate, period: String,
        loans: List<Loan>, schedules: List<RepaymentSchedule>, payments: List<Payment>
    ): OverviewTab {
        val (thisPeriodStart, thisPeriodEnd) = periodBounds(today, period)
        val (nextPeriodStart, nextPeriodEnd) = nextPeriodBounds(thisPeriodEnd, period)

        val totalObligations = loans.sumOf { it.maturityAmount ?: it.principalAmount ?: BigDecimal.ZERO }

        val thisPeriodSchedules = schedules.filter { s ->
            s.dueDate != null && !s.dueDate!!.isBefore(thisPeriodStart) && !s.dueDate!!.isAfter(thisPeriodEnd)
        }
        val thisPeriodDue = thisPeriodSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val paidThisPeriod = payments
            .filter { it.paymentDate != null && !it.paymentDate!!.isBefore(thisPeriodStart) && !it.paymentDate!!.isAfter(thisPeriodEnd) }
            .sumOf { it.amount ?: BigDecimal.ZERO }

        val overdueSchedules = schedules.filter { it.status == RepaymentStatus.OVERDUE }
        val overdueAmount = overdueSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val nextPeriodDue = schedules
            .filter { s -> s.dueDate != null && !s.dueDate!!.isBefore(nextPeriodStart) && !s.dueDate!!.isAfter(nextPeriodEnd) }
            .sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val pastDue = schedules.filter { it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val paidOnTime = pastDue.count { it.status == RepaymentStatus.PAID }
        val onTrackRate = if (pastDue.isNotEmpty()) {
            (paidOnTime.toDouble() / pastDue.size * 100).toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
        } else 0.0

        val totalOutstanding = loans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val obligationsByLender = loans.groupBy { it.lender?.id }.map { (_, lenderLoans) ->
            val lender = lenderLoans.first().lender
            val outstanding = lenderLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
            LenderObligation(
                lenderName = lenderName(lender),
                lenderCode = lender?.lenderCode ?: "",
                outstanding = outstanding,
                currency = lenderLoans.first().currency ?: "USD",
                activeLoans = lenderLoans.size,
                percentage = pct(outstanding, totalOutstanding)
            )
        }.sortedByDescending { it.outstanding }

        val maturityTimeline = loans
            .filter { it.maturityDate != null && !it.maturityDate!!.isBefore(today) }
            .sortedBy { it.maturityDate }
            .map { loan ->
                MaturityEntry(
                    loan.loanCode ?: "", lenderName(loan.lender),
                    loan.maturityDate.toString(), loan.maturityAmount, loan.currency ?: "USD",
                    ChronoUnit.DAYS.between(today, loan.maturityDate).toInt()
                )
            }

        return OverviewTab(
            atAGlance = AtAGlanceMetrics(
                totalObligations, thisPeriodDue, paidThisPeriod, overdueAmount, overdueSchedules.size,
                nextPeriodDue, onTrackRate,
                periodLabel(thisPeriodStart, thisPeriodEnd, period),
                periodLabel(nextPeriodStart, nextPeriodEnd, period)
            ),
            periodTrend = buildPeriodTrend(today, period, schedules, payments),
            obligationsByLender = obligationsByLender,
            maturityTimeline = maturityTimeline
        )
    }

    // ══════════════════════════════════════════════════════════════
    // Tab 2: Cost & Exposure
    // ══════════════════════════════════════════════════════════════

    private fun buildCostExposure(
        today: LocalDate, loans: List<Loan>, schedules: List<RepaymentSchedule>
    ): CostExposureTab {
        val schedulesByLoan = schedules.groupBy { it.loan?.id }

        // Per-loan cost rows
        val loanCosts = loans.map { loan ->
            val loanSchedules = schedulesByLoan[loan.id] ?: emptyList()
            val completedPeriods = loanSchedules.count { it.status == RepaymentStatus.PAID }
            val remainingPeriods = (loan.repaymentPeriods ?: 0) - completedPeriods
            val totalInterest = loan.totalInterest ?: BigDecimal.ZERO
            val totalCost = (loan.principalAmount ?: BigDecimal.ZERO).add(totalInterest)

            LoanCostRow(
                loanCode = loan.loanCode ?: "",
                lenderName = lenderName(loan.lender),
                currency = loan.currency ?: "USD",
                principal = loan.principalAmount ?: BigDecimal.ZERO,
                interestRate = loan.interestRate ?: BigDecimal.ZERO,
                totalInterest = totalInterest,
                monthlyRepayment = loan.monthlyRepayment,
                totalCost = totalCost,
                remainingPeriods = maxOf(remainingPeriods, 0),
                interestModel = loan.interestModel?.name
            )
        }.sortedByDescending { it.totalInterest }

        // Summary
        val totalInterestCost = loanCosts.sumOf { it.totalInterest }
        val totalPrincipal = loans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val avgEffectiveRate = if (totalPrincipal > BigDecimal.ZERO && loans.isNotEmpty()) {
            // Weighted average rate by principal
            loans.sumOf { (it.interestRate ?: BigDecimal.ZERO).multiply(it.principalAmount ?: BigDecimal.ZERO) }
                .divide(totalPrincipal, 2, RoundingMode.HALF_UP).toDouble()
        } else 0.0

        val mostExpensive = loans.maxByOrNull { it.interestRate ?: BigDecimal.ZERO }
        val cheapest = loans.minByOrNull { it.interestRate ?: BigDecimal.ZERO }

        // Lender exposure (enhanced with avg rate and remaining tenure)
        val lenderExposure = loans.groupBy { it.lender?.id }.map { (_, lenderLoans) ->
            val lender = lenderLoans.first().lender
            val lTotalPrincipal = lenderLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
            val lTotalInterest = lenderLoans.sumOf { it.totalInterest ?: BigDecimal.ZERO }
            val lAvgRate = if (lTotalPrincipal > BigDecimal.ZERO) {
                lenderLoans.sumOf { (it.interestRate ?: BigDecimal.ZERO).multiply(it.principalAmount ?: BigDecimal.ZERO) }
                    .divide(lTotalPrincipal, 2, RoundingMode.HALF_UP).toDouble()
            } else 0.0

            val avgRemaining = lenderLoans.map { loan ->
                val loanSchedules = schedulesByLoan[loan.id] ?: emptyList()
                val completed = loanSchedules.count { it.status == RepaymentStatus.PAID }
                maxOf((loan.repaymentPeriods ?: 0) - completed, 0)
            }.average().toInt()

            LenderExposureRow(
                lenderName = lenderName(lender),
                lenderCode = lender?.lenderCode ?: "",
                currency = lenderLoans.first().currency ?: "USD",
                totalPrincipal = lTotalPrincipal,
                totalInterest = lTotalInterest,
                avgRate = lAvgRate,
                loanCount = lenderLoans.size,
                exposurePercent = pct(lTotalPrincipal, totalPrincipal),
                avgRemainingMonths = avgRemaining
            )
        }.sortedByDescending { it.totalPrincipal }

        return CostExposureTab(
            summary = CostSummary(
                totalInterestCost = totalInterestCost,
                avgEffectiveRate = avgEffectiveRate,
                mostExpensiveLoan = mostExpensive?.loanCode,
                mostExpensiveRate = mostExpensive?.interestRate,
                cheapestLoan = cheapest?.loanCode,
                cheapestRate = cheapest?.interestRate
            ),
            loanCosts = loanCosts,
            lenderExposure = lenderExposure
        )
    }

    // ══════════════════════════════════════════════════════════════
    // Tab 3: Performance
    // ══════════════════════════════════════════════════════════════

    private fun buildPerformance(
        today: LocalDate, period: String,
        loans: List<Loan>, schedules: List<RepaymentSchedule>, payments: List<Payment>
    ): PerformanceTab {
        val pastDue = schedules.filter { it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val paidOnTime = pastDue.count { it.status == RepaymentStatus.PAID }
        val overdueCount = pastDue.count { it.status == RepaymentStatus.OVERDUE }
        val onTrackRate = if (pastDue.isNotEmpty()) {
            (paidOnTime.toDouble() / pastDue.size * 100).toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
        } else 0.0

        // On-time streak: count consecutive recent periods where all due items were paid
        val onTimeStreak = calculateOnTimeStreak(today, period, schedules)

        // Average days to pay: for PAID schedules, calculate avg gap between dueDate and actual payment date
        val avgDaysToPay = calculateAvgDaysToPay(pastDue.filter { it.status == RepaymentStatus.PAID }, payments)

        // Period scorecard (last 12 periods)
        val periodScorecard = buildPeriodScorecard(today, period, schedules)

        // Per-lender performance
        val lenderPerformance = loans.groupBy { it.lender?.id }.map { (_, lenderLoans) ->
            val lender = lenderLoans.first().lender
            val loanIds = lenderLoans.mapNotNull { it.id }.toSet()
            val lenderSchedules = pastDue.filter { it.loan?.id in loanIds }
            val lenderPaid = lenderSchedules.count { it.status == RepaymentStatus.PAID }
            val lenderRate = if (lenderSchedules.isNotEmpty()) {
                (lenderPaid.toDouble() / lenderSchedules.size * 100).toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
            } else 0.0

            val lenderPayments = payments.filter { it.loanId in loanIds }
            val lenderAvgDays = calculateAvgDaysToPay(
                lenderSchedules.filter { it.status == RepaymentStatus.PAID }, lenderPayments
            )

            LenderPerformanceRow(
                lenderName = lenderName(lender),
                lenderCode = lender?.lenderCode ?: "",
                totalScheduled = lenderSchedules.size,
                paidOnTime = lenderPaid,
                onTimeRate = lenderRate,
                avgDaysToPay = lenderAvgDays
            )
        }.sortedByDescending { it.onTimeRate }

        return PerformanceTab(
            onTrackRate = onTrackRate,
            onTimeStreak = onTimeStreak,
            avgDaysToPay = avgDaysToPay,
            totalScheduled = pastDue.size,
            totalPaidOnTime = paidOnTime,
            totalOverdue = overdueCount,
            periodScorecard = periodScorecard,
            lenderPerformance = lenderPerformance
        )
    }

    private fun calculateOnTimeStreak(today: LocalDate, period: String, schedules: List<RepaymentSchedule>): Int {
        var streak = 0
        for (i in 0..11) {
            val shifted = when (period.uppercase()) {
                "QUARTERLY" -> today.minusMonths((i * 3).toLong())
                "HALF_YEAR" -> today.minusMonths((i * 6).toLong())
                "ANNUAL" -> today.minusYears(i.toLong())
                else -> today.minusMonths(i.toLong())
            }
            val (pStart, pEnd) = periodBounds(shifted, period)
            val periodSchedules = schedules.filter { s ->
                s.dueDate != null && !s.dueDate!!.isBefore(pStart) && !s.dueDate!!.isAfter(pEnd)
            }
            if (periodSchedules.isEmpty()) continue
            val allPaid = periodSchedules.all { it.status == RepaymentStatus.PAID }
            if (allPaid) streak++ else break
        }
        return streak
    }

    private fun calculateAvgDaysToPay(
        paidSchedules: List<RepaymentSchedule>, payments: List<Payment>
    ): Double? {
        if (paidSchedules.isEmpty()) return null
        // Match schedules to their payments by loanId + approximate date proximity
        val paymentsByLoan = payments.groupBy { it.loanId }
        val daysList = mutableListOf<Long>()
        for (schedule in paidSchedules) {
            val dueDate = schedule.dueDate ?: continue
            val loanPayments = paymentsByLoan[schedule.loan?.id] ?: continue
            // Find the closest payment after/around the due date
            val closestPayment = loanPayments
                .filter { it.paymentDate != null }
                .minByOrNull { kotlin.math.abs(ChronoUnit.DAYS.between(dueDate, it.paymentDate)) }
            if (closestPayment?.paymentDate != null) {
                daysList.add(ChronoUnit.DAYS.between(dueDate, closestPayment.paymentDate))
            }
        }
        return if (daysList.isNotEmpty()) {
            daysList.average().toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
        } else null
    }

    private fun buildPeriodScorecard(today: LocalDate, period: String, schedules: List<RepaymentSchedule>): List<PeriodScore> {
        val scores = mutableListOf<PeriodScore>()
        for (i in 11 downTo 0) {
            val shifted = when (period.uppercase()) {
                "QUARTERLY" -> today.minusMonths((i * 3).toLong())
                "HALF_YEAR" -> today.minusMonths((i * 6).toLong())
                "ANNUAL" -> today.minusYears(i.toLong())
                else -> today.minusMonths(i.toLong())
            }
            val (pStart, pEnd) = periodBounds(shifted, period)
            if (pEnd.isAfter(today)) continue // skip future periods

            val periodSchedules = schedules.filter { s ->
                s.dueDate != null && !s.dueDate!!.isBefore(pStart) && !s.dueDate!!.isAfter(pEnd)
            }
            if (periodSchedules.isEmpty()) continue

            val paid = periodSchedules.count { it.status == RepaymentStatus.PAID }
            val overdue = periodSchedules.count { it.status == RepaymentStatus.OVERDUE }
            val rate = paid.toDouble() / periodSchedules.size
            val rating = when {
                rate >= 0.9 -> "GREEN"
                rate >= 0.5 -> "AMBER"
                else -> "RED"
            }

            scores.add(PeriodScore(
                label = periodLabel(pStart, pEnd, period),
                due = periodSchedules.size,
                paidOnTime = paid,
                overdue = overdue,
                rating = rating
            ))
        }
        return scores
    }

    // ── Helpers ──

    private fun periodBounds(date: LocalDate, period: String): Pair<LocalDate, LocalDate> {
        return when (period.uppercase()) {
            "QUARTERLY" -> {
                val qStart = date.withDayOfMonth(1).withMonth(((date.monthValue - 1) / 3) * 3 + 1)
                qStart to qStart.plusMonths(3).minusDays(1)
            }
            "HALF_YEAR" -> {
                val hStart = if (date.monthValue <= 6) date.withMonth(1).withDayOfMonth(1) else date.withMonth(7).withDayOfMonth(1)
                hStart to hStart.plusMonths(6).minusDays(1)
            }
            "ANNUAL" -> {
                val yStart = date.withMonth(1).withDayOfMonth(1)
                yStart to yStart.plusYears(1).minusDays(1)
            }
            else -> {
                val mStart = date.withDayOfMonth(1)
                mStart to mStart.plusMonths(1).minusDays(1)
            }
        }
    }

    private fun nextPeriodBounds(currentEnd: LocalDate, period: String): Pair<LocalDate, LocalDate> =
        periodBounds(currentEnd.plusDays(1), period)

    @Suppress("UNUSED_PARAMETER")
    private fun periodLabel(start: LocalDate, end: LocalDate, period: String): String {
        val fmt = java.time.format.DateTimeFormatter.ofPattern("MMM yyyy")
        return when (period.uppercase()) {
            "QUARTERLY" -> "Q${(start.monthValue - 1) / 3 + 1} ${start.year}"
            "HALF_YEAR" -> if (start.monthValue <= 6) "H1 ${start.year}" else "H2 ${start.year}"
            "ANNUAL" -> "${start.year}"
            else -> start.format(fmt)
        }
    }

    private fun buildPeriodTrend(
        today: LocalDate, period: String,
        schedules: List<RepaymentSchedule>, payments: List<Payment>
    ): List<PeriodTrendEntry> {
        val entries = mutableListOf<PeriodTrendEntry>()
        for (i in 5 downTo 0) {
            val shifted = when (period.uppercase()) {
                "QUARTERLY" -> today.minusMonths((i * 3).toLong())
                "HALF_YEAR" -> today.minusMonths((i * 6).toLong())
                "ANNUAL" -> today.minusYears(i.toLong())
                else -> today.minusMonths(i.toLong())
            }
            val (pStart, pEnd) = periodBounds(if (i == 0) today else shifted, period)
            entries.add(PeriodTrendEntry(
                label = periodLabel(pStart, pEnd, period),
                due = schedules.filter { it.dueDate != null && !it.dueDate!!.isBefore(pStart) && !it.dueDate!!.isAfter(pEnd) }
                    .sumOf { it.expectedAmount ?: BigDecimal.ZERO },
                paid = payments.filter { it.paymentDate != null && !it.paymentDate!!.isBefore(pStart) && !it.paymentDate!!.isAfter(pEnd) }
                    .sumOf { it.amount ?: BigDecimal.ZERO },
                periodStart = pStart.toString(),
                periodEnd = pEnd.toString()
            ))
        }
        return entries
    }

    private fun lenderName(lender: com.credilink.entity.Lender?): String =
        "${lender?.firstName ?: ""} ${lender?.surname ?: ""}".trim()

    private fun pct(part: BigDecimal, total: BigDecimal): Double =
        if (total > BigDecimal.ZERO) part.multiply(BigDecimal(100)).divide(total, 1, RoundingMode.HALF_UP).toDouble() else 0.0

    /**
     * Task analytics — operational health of the team's task pipeline.
     * Period determines the lookback for time-bound metrics (on-time rate,
     * leaderboard, throughput trend). Point-in-time metrics (currently overdue,
     * open by role) ignore the period and reflect the present moment.
     */
    @GetMapping("/tasks")
    @Transactional(readOnly = true)
    fun getTaskAnalytics(
        @RequestParam(defaultValue = "MONTHLY") period: String,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
    ): ResponseEntity<ApiResponse<com.credilink.dto.response.TaskAnalyticsResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        val today = LocalDate.now()
        val (windowStart, periodLabel) = when (period.uppercase()) {
            "WEEKLY"    -> today.minusDays(7)   to "Last 7 days"
            "QUARTERLY" -> today.minusDays(90)  to "Last 90 days"
            "HALF_YEAR" -> today.minusDays(180) to "Last 6 months"
            "ANNUAL"    -> today.minusDays(365) to "Last 12 months"
            else        -> today.minusDays(30)  to "Last 30 days"
        }
        val windowStartInstant = windowStart.atStartOfDay(java.time.ZoneOffset.UTC).toInstant()
        val windowEndInstant = today.plusDays(1).atStartOfDay(java.time.ZoneOffset.UTC).toInstant()

        // Pull tasks scoped by portfolio (via loan -> portfolio) when set, else tenant-wide.
        val tasksPage = if (portfolioId != null) {
            taskRepository.findTasksForPortfolio(tenantId, portfolioId, PageRequest.of(0, 5000))
        } else {
            taskRepository.findByTenantId(tenantId, PageRequest.of(0, 5000))
        }
        val allTasks = tasksPage.content

        // ── On-time completion rate (window) ──
        val completedInWindow = allTasks.filter {
            it.status == com.credilink.enums.TaskStatus.COMPLETED &&
                it.completedAt != null &&
                !it.completedAt!!.isBefore(windowStartInstant) &&
                it.completedAt!!.isBefore(windowEndInstant)
        }
        val onTimeCount = completedInWindow.count { t ->
            val due = t.dueDate ?: return@count true  // no due date → counted as on-time
            val completedDate = t.completedAt!!.atZone(java.time.ZoneOffset.UTC).toLocalDate()
            !completedDate.isAfter(due)
        }.toLong()
        val totalCompleted = completedInWindow.size.toLong()
        val onTimeRate = if (totalCompleted > 0) onTimeCount.toDouble() / totalCompleted * 100 else null

        // ── Currently overdue (point-in-time) ──
        val openTasks = allTasks.filter { it.status.name in listOf("OPEN", "IN_PROGRESS", "PENDING") }
        val overdueOpen = openTasks.filter { it.dueDate != null && it.dueDate!!.isBefore(today) }
        val overdueAges = overdueOpen.map { java.time.temporal.ChronoUnit.DAYS.between(it.dueDate, today) }
        val overdueResp = com.credilink.dto.response.OverdueBreakdownResponse(
            total = overdueOpen.size.toLong(),
            under7Days = overdueAges.count { it < 7 }.toLong(),
            days7to30 = overdueAges.count { it in 7..30 }.toLong(),
            over30Days = overdueAges.count { it > 30 }.toLong(),
        )

        // ── Throughput: created vs completed grouped by sub-period ──
        // Use weekly buckets for periods >= 30 days, daily otherwise.
        val daySpan = java.time.temporal.ChronoUnit.DAYS.between(windowStart, today).toInt()
        val bucketDays = if (daySpan >= 28) 7 else 1
        val buckets = mutableListOf<Pair<LocalDate, LocalDate>>()
        var cursor = windowStart
        while (!cursor.isAfter(today)) {
            val bucketEnd = cursor.plusDays((bucketDays - 1).toLong()).coerceAtMost(today)
            buckets.add(cursor to bucketEnd)
            cursor = cursor.plusDays(bucketDays.toLong())
        }
        val throughput = buckets.map { (s, e) ->
            val sInstant = s.atStartOfDay(java.time.ZoneOffset.UTC).toInstant()
            val eInstant = e.plusDays(1).atStartOfDay(java.time.ZoneOffset.UTC).toInstant()
            val created = allTasks.count {
                it.createdAt != null && !it.createdAt!!.isBefore(sInstant) && it.createdAt!!.isBefore(eInstant)
            }.toLong()
            val completed = allTasks.count {
                it.status == com.credilink.enums.TaskStatus.COMPLETED &&
                    it.completedAt != null && !it.completedAt!!.isBefore(sInstant) && it.completedAt!!.isBefore(eInstant)
            }.toLong()
            com.credilink.dto.response.ThroughputPointResponse(
                periodLabel = if (bucketDays == 1) s.toString().substring(5) else "${s.toString().substring(5)}–${e.toString().substring(5)}",
                created = created,
                completed = completed,
            )
        }

        // ── Assignee leaderboard (top 10 by completed count in window) ──
        val byAssignee = completedInWindow.groupingBy { it.assignedTo }.eachCount()
            .filterKeys { it != null }
            .entries
            .sortedByDescending { it.value }
            .take(10)
        val assigneeUserIds = byAssignee.mapNotNull { it.key }.distinct()
        val userMap = if (assigneeUserIds.isNotEmpty()) {
            userRepository.findAllById(assigneeUserIds).associate { it.id!! to "${it.firstName ?: ""} ${it.lastName ?: ""}".trim() }
        } else emptyMap()
        val leaderboard = byAssignee.mapNotNull { (uid, count) ->
            uid?.let {
                com.credilink.dto.response.AssigneeStatResponse(
                    userId = it.toString(),
                    name = userMap[it] ?: "Unknown user",
                    completedCount = count.toLong(),
                )
            }
        }

        // ── Open by role pool (tasks where assignedTo is null and a role is set) ──
        val openByRole = openTasks
            .filter { it.assignedTo == null && it.assignedRoles.isNotEmpty() }
            .flatMap { it.assignedRoles }
            .groupingBy { it }
            .eachCount()
            .entries
            .sortedByDescending { it.value }
            .take(10)
            .map { (role, count) -> com.credilink.dto.response.RoleStatResponse(role = role, openCount = count.toLong()) }

        // ── Median turnaround (createdAt → completedAt) for completions in the window ──
        val turnaroundDays = completedInWindow
            .filter { it.createdAt != null && it.completedAt != null }
            .map { java.time.Duration.between(it.createdAt, it.completedAt).toMinutes().toDouble() / (60 * 24) }
            .sorted()
        val medianTurnaround = if (turnaroundDays.isEmpty()) {
            null
        } else {
            val mid = turnaroundDays.size / 2
            val raw = if (turnaroundDays.size % 2 == 1) turnaroundDays[mid]
                      else (turnaroundDays[mid - 1] + turnaroundDays[mid]) / 2.0
            kotlin.math.round(raw * 10) / 10.0
        }

        // ── Completion mix: auto (system fired the close) vs manual (user clicked) ──
        val autoReasons = setOf(
            com.credilink.enums.TaskClosureReason.REPAYMENT_RECORDED,
            com.credilink.enums.TaskClosureReason.AUTO_LOAN_CLOSED,
        )
        val autoCount = completedInWindow.count { it.closureReason in autoReasons }.toLong()
        val manualCount = (completedInWindow.size - autoCount).coerceAtLeast(0)

        val response = com.credilink.dto.response.TaskAnalyticsResponse(
            periodLabel = periodLabel,
            periodStart = windowStart.toString(),
            periodEnd = today.toString(),
            onTimeCompletionRate = onTimeRate?.let { kotlin.math.round(it * 10) / 10.0 },
            onTimeCompletedCount = onTimeCount,
            totalCompletedInPeriod = totalCompleted,
            currentlyOverdue = overdueResp,
            throughput = throughput,
            assigneeLeaderboard = leaderboard,
            openByRole = openByRole,
            medianTurnaroundDays = medianTurnaround,
            completionMix = com.credilink.dto.response.CompletionMixResponse(auto = autoCount, manual = manualCount),
        )

        return ResponseEntity.ok(ApiResponse(data = response, message = "Success", status = 200))
    }
}
