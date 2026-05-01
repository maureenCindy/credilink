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
import org.slf4j.LoggerFactory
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
    val maturityTimeline: List<MaturityEntry>,
    val overdueAgeing: OverdueAgeing,
    val priorityActions: List<PriorityAction>,
    val nextPayment: NextPayment?,
    /** Forward-looking daily breakdown for the next 14 days — gives the borrower a planning view. */
    val next14DaysDue: List<DailyDue>,
    /** Repayment reminder offset days configured for this portfolio (e.g. [7, 3, 1, 0]) — surfaced
     * as a chip on the Next Payment card so the user knows the system has their back. Empty list
     * means no repayment reminder subscriptions are active. */
    val repaymentReminderOffsets: List<Int>,
)

data class DailyDue(
    val date: String,
    val amount: BigDecimal,
    val count: Int,
    val currency: String,
)

data class AtAGlanceMetrics(
    val totalObligations: BigDecimal,
    val activeExposure: BigDecimal,
    val thisPeriodDue: BigDecimal,
    val paidThisPeriod: BigDecimal,
    val collectionGap: BigDecimal,
    val overdue: BigDecimal,
    val overdueCount: Int,
    val nextPeriodDue: BigDecimal,
    val maturingInRange: BigDecimal,
    val maturingInRangeCount: Int,
    val onTrackRate: Double,
    val periodLabel: String,
    val nextPeriodLabel: String,
    val rangeStart: String,
    val rangeEnd: String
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

data class OverdueAgeing(
    val under7Days: OverdueBucket,
    val days7to30: OverdueBucket,
    val over30Days: OverdueBucket
)

data class OverdueBucket(
    val count: Int,
    val amount: BigDecimal
)

data class PriorityAction(
    val severity: String,
    val title: String,
    val message: String,
    val amount: BigDecimal?,
    val currency: String?,
    val loanCode: String?,
    val lenderName: String?,
    val dueDate: String?
)

data class NextPayment(
    val loanCode: String,
    val lenderName: String,
    val dueDate: String,
    val amount: BigDecimal,
    val currency: String,
    val daysUntilDue: Int
)

// ── Tab 2: Cost & Exposure ──

data class CostExposureTab(
    val summary: CostSummary,
    val loanCosts: List<LoanCostRow>,
    val lenderExposure: List<LenderExposureRow>,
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
    /** Highest historical streak — gives the user something to beat instead of an absolute number. */
    val bestStreak: Int,
    val avgDaysToPay: Double?,
    val totalScheduled: Int,
    val totalPaidOnTime: Int,
    val totalOverdue: Int,
    /** On-time rate for schedules due in the last 3 months — paired with prior3MonthsOnTimeRate
     *  to show direction. Null when there isn't enough history to compute either side. */
    val current3MonthsOnTimeRate: Double?,
    val prior3MonthsOnTimeRate: Double?,
    val periodScorecard: List<PeriodScore>,
    val lenderPerformance: List<LenderPerformanceRow>,
    /** Per-loan performance — catches the "one bad loan with an otherwise good lender" case. */
    val loanPerformance: List<LoanPerformanceRow>,
)

data class LoanPerformanceRow(
    val loanCode: String,
    val lenderName: String,
    val totalScheduled: Int,
    val paidOnTime: Int,
    val onTimeRate: Double,
    val avgDaysToPay: Double?,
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
    private val notificationSubscriptionRepository: com.credilink.repository.NotificationSubscriptionRepository,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
    private val objectMapper: com.fasterxml.jackson.databind.ObjectMapper,
) {

    private val log = LoggerFactory.getLogger(javaClass)

    // Thin aliases so the controller body stays readable while the testable logic lives
    // in com.credilink.util.AnalyticsHelpers (covered by AnalyticsHelpersTest).
    private fun todayIn(zoneId: String?): LocalDate = com.credilink.util.AnalyticsHelpers.todayIn(zoneId)
    private fun resolveDisplayCurrency(portfolioCurrency: String?, loans: List<Loan>): String =
        com.credilink.util.AnalyticsHelpers.resolveDisplayCurrency(portfolioCurrency, loans)

    companion object {
        private val ACTIVE_STATUSES = listOf(LoanStatus.ACTIVE)
    }

    @GetMapping
    @Transactional(readOnly = true)
    fun getAnalytics(
        @RequestParam(defaultValue = "MONTHLY") period: String,
        @RequestParam(required = false) from: String?,
        @RequestParam(required = false) to: String?,
        @RequestParam(defaultValue = "MONTH") groupBy: String,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<AnalyticsResponse>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId

        // Resolve the portfolio context — drives display currency and "today" timezone.
        val portfolio = portfolioId?.let { portfolioRepository.findByIdAndTenantId(it, tenantId) }
        val today = todayIn(portfolio?.timezone)

        // ── Shared data fetch (single batch for all tabs) ──
        val fetchedLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, ACTIVE_STATUSES)
        val activeLoans = if (portfolioId != null) fetchedLoans.filter { it.portfolio?.id == portfolioId } else fetchedLoans
        val activeLoanIds = activeLoans.mapNotNull { it.id }

        val displayCurrency = resolveDisplayCurrency(portfolio?.defaultCurrency, activeLoans)
        // Loans whose currency doesn't match the display currency are excluded from scalar
        // totals to avoid mixing apples + oranges; they still appear in per-loan tables where
        // the currency is rendered alongside the amount, so nothing is hidden in the UI.
        // The 1-currency-per-portfolio rule means this should never trigger in normal use —
        // log a warning if it does so the integrity issue is visible in ops dashboards.
        val sameCurrencyLoans = activeLoans.filter { (it.currency ?: displayCurrency) == displayCurrency }
        val mismatchCount = activeLoans.size - sameCurrencyLoans.size
        if (mismatchCount > 0) {
            log.warn(
                "Currency mismatch in tenant={} portfolio={}: {} loan(s) have currency != portfolio default ({}). Violates the 1-currency-per-portfolio rule.",
                tenantId, portfolioId, mismatchCount, displayCurrency,
            )
        }
        val sameCurrencyLoanIds = sameCurrencyLoans.mapNotNull { it.id }.toSet()
        // Schedules and payments are filtered by loan to keep totals consistent with the loan
        // filter — otherwise the schedule sums could include foreign-currency values.
        val sameCurrencySchedules = if (activeLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(activeLoanIds)
                .filter { it.loan?.id in sameCurrencyLoanIds }
        } else emptyList()
        // Full schedules (including foreign-currency) — used by Tasks-like surfaces that don't
        // sum money. Currently buildPerformance walks all schedules regardless of currency
        // because its metrics are counts/percentages, not amounts.
        val allSchedules = if (activeLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(activeLoanIds)
        } else emptyList()

        val sameCurrencyPayments = if (sameCurrencyLoanIds.isNotEmpty()) {
            paymentRepository.findByLoanIdIn(sameCurrencyLoanIds.toList()).filter { it.status == PaymentStatus.VERIFIED }
        } else emptyList()
        val allPayments = if (activeLoanIds.isNotEmpty()) {
            paymentRepository.findByLoanIdIn(activeLoanIds).filter { it.status == PaymentStatus.VERIFIED }
        } else emptyList()

        // ── Build all three tabs ──
        val (rangeStart, rangeEnd) = requestedRange(today, period, from, to)
        val effectiveGroupBy = normalizeGroupBy(groupBy, period)
        val overview = buildOverview(today, rangeStart, rangeEnd, effectiveGroupBy, sameCurrencyLoans, sameCurrencySchedules, sameCurrencyPayments, tenantId, portfolioId)
        val costExposure = buildCostExposure(today, sameCurrencyLoans, sameCurrencySchedules)
        val performance = buildPerformance(today, effectiveGroupBy, activeLoans, allSchedules, allPayments)

        return ResponseEntity.ok(ApiResponse(
            data = AnalyticsResponse(overview, costExposure, performance),
            message = "Success", status = 200
        ))
    }

    // ══════════════════════════════════════════════════════════════
    // Tab 1: Overview
    // ══════════════════════════════════════════════════════════════

    private fun buildOverview(
        today: LocalDate, rangeStart: LocalDate, rangeEnd: LocalDate, groupBy: String,
        loans: List<Loan>, schedules: List<RepaymentSchedule>, payments: List<Payment>,
        tenantId: UUID, portfolioId: UUID?,
    ): OverviewTab {
        val (nextPeriodStart, nextPeriodEnd) = nextRangeBounds(rangeEnd, rangeStart, rangeEnd)

        val totalObligations = loans.sumOf { it.maturityAmount ?: it.principalAmount ?: BigDecimal.ZERO }
        val unpaidSchedules = schedules.filter { it.status != RepaymentStatus.PAID && it.status != RepaymentStatus.WAIVED }
        val activeExposureFromSchedules = unpaidSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
        val activeExposure = if (activeExposureFromSchedules > BigDecimal.ZERO) activeExposureFromSchedules else totalObligations

        val thisPeriodSchedules = schedules.filter { s ->
            s.dueDate != null && !s.dueDate!!.isBefore(rangeStart) && !s.dueDate!!.isAfter(rangeEnd)
        }
        val thisPeriodDue = thisPeriodSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val paidThisPeriod = payments
            .filter { it.paymentDate != null && !it.paymentDate!!.isBefore(rangeStart) && !it.paymentDate!!.isAfter(rangeEnd) }
            .sumOf { it.amount ?: BigDecimal.ZERO }
        val collectionGap = thisPeriodDue.subtract(paidThisPeriod).max(BigDecimal.ZERO)

        val overdueSchedules = schedules.filter {
            it.status == RepaymentStatus.OVERDUE || (
                it.dueDate != null &&
                    it.dueDate!!.isBefore(today) &&
                    it.status != RepaymentStatus.PAID &&
                    it.status != RepaymentStatus.WAIVED
                )
        }
        val overdueAmount = overdueSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
        val overdueAgeing = buildOverdueAgeing(today, overdueSchedules)

        val nextPeriodDue = schedules
            .filter { s -> s.dueDate != null && !s.dueDate!!.isBefore(nextPeriodStart) && !s.dueDate!!.isAfter(nextPeriodEnd) }
            .sumOf { it.expectedAmount ?: BigDecimal.ZERO }

        val maturingLoansInRange = loans.filter {
            it.maturityDate != null && !it.maturityDate!!.isBefore(rangeStart) && !it.maturityDate!!.isAfter(rangeEnd)
        }
        val maturingInRange = maturingLoansInRange.sumOf { it.maturityAmount ?: it.principalAmount ?: BigDecimal.ZERO }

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
            .take(12)
            .map { loan ->
                MaturityEntry(
                    loan.loanCode ?: "", lenderName(loan.lender),
                    loan.maturityDate.toString(), loan.maturityAmount, loan.currency ?: "USD",
                    ChronoUnit.DAYS.between(today, loan.maturityDate).toInt()
                )
            }

        val nextPayment = unpaidSchedules
            .filter { it.dueDate != null && !it.dueDate!!.isBefore(today) }
            .minByOrNull { it.dueDate!! }
            ?.let { schedule ->
                val loan = schedule.loan
                NextPayment(
                    loanCode = loan?.loanCode ?: "",
                    lenderName = lenderName(loan?.lender),
                    dueDate = schedule.dueDate.toString(),
                    amount = schedule.expectedAmount ?: BigDecimal.ZERO,
                    currency = loan?.currency ?: "USD",
                    daysUntilDue = ChronoUnit.DAYS.between(today, schedule.dueDate).toInt()
                )
            }

        val priorityActions = buildPriorityActions(today, overdueSchedules, unpaidSchedules, maturingLoansInRange)

        // Forward-looking daily breakdown: each of the next 14 days, including days with zero due
        // (so the chart bars maintain a stable x-axis). Currency is taken from the first non-zero
        // day; mixed currencies fall back to the portfolio default upstream.
        val horizonStart = today
        val horizonEnd = today.plusDays(13)
        val byDay = unpaidSchedules
            .filter { it.dueDate != null && !it.dueDate!!.isBefore(horizonStart) && !it.dueDate!!.isAfter(horizonEnd) }
            .groupBy { it.dueDate!! }
        val next14DaysDue = (0L..13L).map { offset ->
            val date = horizonStart.plusDays(offset)
            val rows = byDay[date].orEmpty()
            val currency = rows.firstOrNull()?.loan?.currency ?: "USD"
            DailyDue(
                date = date.toString(),
                amount = rows.sumOf { it.expectedAmount ?: BigDecimal.ZERO },
                count = rows.size,
                currency = currency,
            )
        }

        // Reminder offsets: read the user's active subscriptions for repayment-related reminders
        // and project them as a list of distinct days-before-due. The Next Payment card shows
        // these as a chip so the user can confirm the system will alert them in time. Empty list
        // means the user has turned reminders off — the UI surfaces this with a warning state.
        val repaymentReminderOffsets = if (portfolioId != null) {
            collectRepaymentReminderOffsets(portfolioId, tenantId)
        } else emptyList()

        return OverviewTab(
            atAGlance = AtAGlanceMetrics(
                totalObligations = totalObligations,
                activeExposure = activeExposure,
                thisPeriodDue = thisPeriodDue,
                paidThisPeriod = paidThisPeriod,
                collectionGap = collectionGap,
                overdue = overdueAmount,
                overdueCount = overdueSchedules.size,
                nextPeriodDue = nextPeriodDue,
                maturingInRange = maturingInRange,
                maturingInRangeCount = maturingLoansInRange.size,
                onTrackRate = onTrackRate,
                periodLabel = rangeLabel(rangeStart, rangeEnd),
                nextPeriodLabel = rangeLabel(nextPeriodStart, nextPeriodEnd),
                rangeStart = rangeStart.toString(),
                rangeEnd = rangeEnd.toString()
            ),
            periodTrend = buildPeriodTrend(rangeStart, rangeEnd, groupBy, schedules, payments),
            obligationsByLender = obligationsByLender,
            maturityTimeline = maturityTimeline,
            overdueAgeing = overdueAgeing,
            priorityActions = priorityActions,
            nextPayment = nextPayment,
            next14DaysDue = next14DaysDue,
            repaymentReminderOffsets = repaymentReminderOffsets,
        )
    }

    /**
     * Pulls offset days from active REPAYMENT_DUE_SOON subscriptions in this portfolio.
     * Distinct, sorted descending so chip reads naturally as "7d, 3d, 1d, on due".
     * Other repayment events (REPAYMENT_MISSED, LOAN_OVERDUE) fire after the due date so they
     * don't help the user "avoid" — only pre-due offsets are surfaced here.
     */
    private fun collectRepaymentReminderOffsets(portfolioId: UUID, tenantId: UUID): List<Int> {
        val subs = notificationSubscriptionRepository
            .findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(
                portfolioId, tenantId, com.credilink.enums.NotificationEventType.REPAYMENT_DUE_SOON
            )
        if (subs.isEmpty()) return emptyList()
        return subs.mapNotNull { sub ->
            sub.conditions?.let { raw ->
                runCatching {
                    objectMapper.readValue(raw, com.credilink.service.NotificationSubscriptionConditions::class.java).offsetDays
                }.getOrNull()
            } ?: com.credilink.enums.NotificationEventType.REPAYMENT_DUE_SOON.defaultOffsetDays
        }.distinct().sortedDescending()
    }

    // ══════════════════════════════════════════════════════════════
    // Tab 2: Cost & Exposure
    // ══════════════════════════════════════════════════════════════

    private fun buildCostExposure(
        today: LocalDate, loans: List<Loan>, schedules: List<RepaymentSchedule>,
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
            lenderExposure = lenderExposure,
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

        // 3-month trend: compare on-time rate of the last 3 months vs the 3 months before that.
        // Null sides when there are no past-due schedules in that window — the UI hides the
        // delta indicator when either side is null rather than showing a misleading "+0%".
        val current3MonthsStart = today.minusMonths(3)
        val prior3MonthsStart = today.minusMonths(6)
        val current3MonthsRate = onTimeRateForRange(schedules, current3MonthsStart, today)
        val prior3MonthsRate = onTimeRateForRange(schedules, prior3MonthsStart, current3MonthsStart)

        // Best streak: longest historical run of all-paid periods. Walks all periods that have
        // schedules (skipping empty months) until it finds a non-all-paid period — restarts and
        // tracks the max. Capped at 36 lookback periods to keep the loop bounded for portfolios
        // with very long history.
        val bestStreak = calculateBestStreak(today, period, schedules, lookback = 36)

        // Per-loan performance — same metrics as per-lender, but at loan grain.
        val loanPerformance = loans.map { loan ->
            val loanIdNullable = loan.id
            val loanSchedules = if (loanIdNullable != null) {
                pastDue.filter { it.loan?.id == loanIdNullable }
            } else emptyList()
            val loanPaid = loanSchedules.count { it.status == RepaymentStatus.PAID }
            val loanRate = if (loanSchedules.isNotEmpty()) {
                (loanPaid.toDouble() / loanSchedules.size * 100).toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
            } else 0.0
            val loanPayments = if (loanIdNullable != null) payments.filter { it.loanId == loanIdNullable } else emptyList()
            val loanAvgDays = calculateAvgDaysToPay(loanSchedules.filter { it.status == RepaymentStatus.PAID }, loanPayments)
            LoanPerformanceRow(
                loanCode = loan.loanCode ?: "",
                lenderName = lenderName(loan.lender),
                totalScheduled = loanSchedules.size,
                paidOnTime = loanPaid,
                onTimeRate = loanRate,
                avgDaysToPay = loanAvgDays,
            )
        }
            .filter { it.totalScheduled > 0 } // hide loans with no schedule activity yet
            .sortedBy { it.onTimeRate } // worst first — the actionable order

        return PerformanceTab(
            onTrackRate = onTrackRate,
            onTimeStreak = onTimeStreak,
            bestStreak = bestStreak,
            avgDaysToPay = avgDaysToPay,
            totalScheduled = pastDue.size,
            totalPaidOnTime = paidOnTime,
            totalOverdue = overdueCount,
            current3MonthsOnTimeRate = current3MonthsRate,
            prior3MonthsOnTimeRate = prior3MonthsRate,
            periodScorecard = periodScorecard,
            lenderPerformance = lenderPerformance,
            loanPerformance = loanPerformance,
        )
    }

    /**
     * On-time rate over a [start, end) window. Returns null when no past-due schedules fall
     * inside the window — distinguishes "no history" from "100% on time" for a window the
     * user has no data for.
     */
    private fun onTimeRateForRange(
        schedules: List<RepaymentSchedule>, start: LocalDate, end: LocalDate
    ): Double? {
        val inRange = schedules.filter {
            val d = it.dueDate ?: return@filter false
            !d.isBefore(start) && d.isBefore(end)
        }
        if (inRange.isEmpty()) return null
        val paid = inRange.count { it.status == RepaymentStatus.PAID }
        return (paid.toDouble() / inRange.size * 100).toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
    }

    /**
     * Walks `lookback` periods and tracks the longest run of all-paid periods. Different from
     * onTimeStreak (which counts the current run from today backwards): bestStreak finds the
     * historical best so the UI can show "Current 4 / Best 8" — gives the borrower something
     * to beat without punishing them for a single recent slipup.
     */
    private fun calculateBestStreak(
        today: LocalDate, period: String, schedules: List<RepaymentSchedule>, lookback: Int
    ): Int {
        var best = 0
        var current = 0
        for (i in 0 until lookback) {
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
            if (allPaid) {
                current++
                if (current > best) best = current
            } else {
                current = 0
            }
        }
        return best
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

    private fun requestedRange(today: LocalDate, period: String, from: String?, to: String?): Pair<LocalDate, LocalDate> {
        if (!from.isNullOrBlank() && !to.isNullOrBlank()) {
            val start = LocalDate.parse(from)
            val end = LocalDate.parse(to)
            return if (end.isBefore(start)) end to start else start to end
        }

        return when (period.uppercase()) {
            "NEXT_30_DAYS" -> today to today.plusDays(30)
            "THIS_QUARTER", "QUARTERLY" -> periodBounds(today, "QUARTERLY")
            "YEAR_TO_DATE" -> today.withDayOfYear(1) to today
            "LAST_12_MONTHS" -> today.minusMonths(12).plusDays(1) to today
            "ANNUAL" -> periodBounds(today, "ANNUAL")
            else -> periodBounds(today, "MONTHLY")
        }
    }

    private fun normalizeGroupBy(groupBy: String, legacyPeriod: String): String {
        val normalized = groupBy.uppercase()
        if (normalized in setOf("WEEK", "MONTH", "QUARTER", "YEAR")) return normalized
        return when (legacyPeriod.uppercase()) {
            "QUARTERLY" -> "QUARTER"
            "ANNUAL" -> "YEAR"
            else -> "MONTH"
        }
    }

    private fun nextRangeBounds(currentEnd: LocalDate, currentStart: LocalDate, currentRangeEnd: LocalDate): Pair<LocalDate, LocalDate> {
        val days = ChronoUnit.DAYS.between(currentStart, currentRangeEnd).coerceAtLeast(0)
        val nextStart = currentEnd.plusDays(1)
        return nextStart to nextStart.plusDays(days)
    }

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

    private fun rangeLabel(start: LocalDate, end: LocalDate): String {
        val fmt = java.time.format.DateTimeFormatter.ofPattern("MMM d, yyyy")
        return "${start.format(fmt)} - ${end.format(fmt)}"
    }

    private fun buildPeriodTrend(
        rangeStart: LocalDate, rangeEnd: LocalDate, groupBy: String,
        schedules: List<RepaymentSchedule>, payments: List<Payment>
    ): List<PeriodTrendEntry> {
        return trendBuckets(rangeStart, rangeEnd, groupBy).map { (pStart, pEnd) ->
            PeriodTrendEntry(
                label = bucketLabel(pStart, groupBy),
                due = schedules.filter { it.dueDate != null && !it.dueDate!!.isBefore(pStart) && !it.dueDate!!.isAfter(pEnd) }
                    .sumOf { it.expectedAmount ?: BigDecimal.ZERO },
                paid = payments.filter { it.paymentDate != null && !it.paymentDate!!.isBefore(pStart) && !it.paymentDate!!.isAfter(pEnd) }
                    .sumOf { it.amount ?: BigDecimal.ZERO },
                periodStart = pStart.toString(),
                periodEnd = pEnd.toString()
            )
        }
    }

    private fun trendBuckets(rangeStart: LocalDate, rangeEnd: LocalDate, groupBy: String): List<Pair<LocalDate, LocalDate>> {
        val buckets = mutableListOf<Pair<LocalDate, LocalDate>>()
        var cursor = alignBucketStart(rangeStart, groupBy)
        while (!cursor.isAfter(rangeEnd)) {
            val bucketEnd = when (groupBy.uppercase()) {
                "WEEK" -> cursor.plusWeeks(1).minusDays(1)
                "QUARTER" -> cursor.plusMonths(3).minusDays(1)
                "YEAR" -> cursor.plusYears(1).minusDays(1)
                else -> cursor.plusMonths(1).minusDays(1)
            }
            val start = if (cursor.isBefore(rangeStart)) rangeStart else cursor
            val end = if (bucketEnd.isAfter(rangeEnd)) rangeEnd else bucketEnd
            buckets.add(start to end)
            cursor = bucketEnd.plusDays(1)
        }
        return buckets
    }

    private fun alignBucketStart(date: LocalDate, groupBy: String): LocalDate {
        return when (groupBy.uppercase()) {
            "WEEK" -> date.minusDays((date.dayOfWeek.value - 1).toLong())
            "QUARTER" -> date.withDayOfMonth(1).withMonth(((date.monthValue - 1) / 3) * 3 + 1)
            "YEAR" -> date.withDayOfYear(1)
            else -> date.withDayOfMonth(1)
        }
    }

    private fun bucketLabel(start: LocalDate, groupBy: String): String {
        val monthFmt = java.time.format.DateTimeFormatter.ofPattern("MMM yyyy")
        return when (groupBy.uppercase()) {
            "WEEK" -> "Wk ${start.format(java.time.format.DateTimeFormatter.ofPattern("MMM d"))}"
            "QUARTER" -> "Q${(start.monthValue - 1) / 3 + 1} ${start.year}"
            "YEAR" -> "${start.year}"
            else -> start.format(monthFmt)
        }
    }

    private fun buildOverdueAgeing(today: LocalDate, overdueSchedules: List<RepaymentSchedule>): OverdueAgeing {
        fun bucket(range: IntRange): OverdueBucket {
            val rows = overdueSchedules.filter { schedule ->
                val dueDate = schedule.dueDate ?: return@filter false
                ChronoUnit.DAYS.between(dueDate, today).toInt() in range
            }
            return OverdueBucket(rows.size, rows.sumOf { it.expectedAmount ?: BigDecimal.ZERO })
        }

        val older = overdueSchedules.filter { schedule ->
            val dueDate = schedule.dueDate ?: return@filter false
            ChronoUnit.DAYS.between(dueDate, today).toInt() > 30
        }
        return OverdueAgeing(
            under7Days = bucket(1..6),
            days7to30 = bucket(7..30),
            over30Days = OverdueBucket(older.size, older.sumOf { it.expectedAmount ?: BigDecimal.ZERO })
        )
    }

    private fun buildPriorityActions(
        today: LocalDate,
        overdueSchedules: List<RepaymentSchedule>,
        unpaidSchedules: List<RepaymentSchedule>,
        maturingLoansInRange: List<Loan>
    ): List<PriorityAction> {
        val actions = mutableListOf<PriorityAction>()

        overdueSchedules
            .sortedWith(compareByDescending<RepaymentSchedule> { it.expectedAmount ?: BigDecimal.ZERO }.thenBy { it.dueDate })
            .take(3)
            .forEach { schedule ->
                val loan = schedule.loan
                val daysLate = schedule.dueDate?.let { ChronoUnit.DAYS.between(it, today).toInt() } ?: 0
                actions.add(PriorityAction(
                    severity = if (daysLate > 30) "HIGH" else "URGENT",
                    title = "Clear overdue repayment",
                    message = "$daysLate day(s) overdue",
                    amount = schedule.expectedAmount,
                    currency = loan?.currency,
                    loanCode = loan?.loanCode,
                    lenderName = lenderName(loan?.lender),
                    dueDate = schedule.dueDate?.toString()
                ))
            }

        unpaidSchedules
            .filter { it.dueDate != null && !it.dueDate!!.isBefore(today) && !it.dueDate!!.isAfter(today.plusDays(14)) }
            .sortedBy { it.dueDate }
            .take(3 - actions.size)
            .forEach { schedule ->
                val loan = schedule.loan
                actions.add(PriorityAction(
                    severity = "MEDIUM",
                    title = "Upcoming repayment",
                    message = "Due in ${ChronoUnit.DAYS.between(today, schedule.dueDate).toInt()} day(s)",
                    amount = schedule.expectedAmount,
                    currency = loan?.currency,
                    loanCode = loan?.loanCode,
                    lenderName = lenderName(loan?.lender),
                    dueDate = schedule.dueDate?.toString()
                ))
            }

        if (actions.size < 3) {
            maturingLoansInRange
                .sortedBy { it.maturityDate }
                .take(3 - actions.size)
                .forEach { loan ->
                    actions.add(PriorityAction(
                        severity = "INFO",
                        title = "Loan maturing in range",
                        message = "Review maturity cash requirement",
                        amount = loan.maturityAmount ?: loan.principalAmount,
                        currency = loan.currency,
                        loanCode = loan.loanCode,
                        lenderName = lenderName(loan.lender),
                        dueDate = loan.maturityDate?.toString()
                    ))
                }
        }

        return actions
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
        val portfolio = portfolioId?.let { portfolioRepository.findByIdAndTenantId(it, tenantId) }
        val today = todayIn(portfolio?.timezone)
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
        // The 5000-row cap is sized for typical borrowers; larger tenants cross it rarely.
        // We log a warning when truncation happens so it's visible in ops dashboards rather
        // than silently producing an undercount.
        val taskPageSize = 5000
        val tasksPage = if (portfolioId != null) {
            taskRepository.findTasksForPortfolio(tenantId, portfolioId, PageRequest.of(0, taskPageSize))
        } else {
            taskRepository.findByTenantId(tenantId, PageRequest.of(0, taskPageSize))
        }
        val allTasks = tasksPage.content
        if (tasksPage.totalElements > taskPageSize) {
            log.warn(
                "Task analytics truncated for tenant={} portfolio={}: showing {} of {} total tasks. Consider raising the cap or paginating.",
                tenantId, portfolioId, allTasks.size, tasksPage.totalElements
            )
        }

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

        // ── Tasks by category — open + completed counts. Categories are limited to the three
        //    documented values; anything else is bucketed under custom for safety.
        fun categoryOf(t: com.credilink.entity.Task): String = when (t.category?.name?.lowercase()) {
            "repayment" -> "repayment"
            "document" -> "document"
            else -> "custom"
        }
        val openByCategory = openTasks.groupingBy { categoryOf(it) }.eachCount()
        val completedByCategory = completedInWindow.groupingBy { categoryOf(it) }.eachCount()
        val tasksByCategory = com.credilink.dto.response.TasksByCategoryResponse(
            open = com.credilink.dto.response.CategoryCounts(
                repayment = (openByCategory["repayment"] ?: 0).toLong(),
                document = (openByCategory["document"] ?: 0).toLong(),
                custom = (openByCategory["custom"] ?: 0).toLong(),
            ),
            completed = com.credilink.dto.response.CategoryCounts(
                repayment = (completedByCategory["repayment"] ?: 0).toLong(),
                document = (completedByCategory["document"] ?: 0).toLong(),
                custom = (completedByCategory["custom"] ?: 0).toLong(),
            ),
        )

        // ── Most overdue tasks — top 5 by days overdue (we keep 20 for modal drill-down headroom).
        //    The actionable replacement for the old Open-by-role-pool section: shows the borrower
        //    exactly what to attack first.
        val overdueLoanIds = overdueOpen.mapNotNull { it.loanId }.distinct()
        val loanCodeMap = if (overdueLoanIds.isNotEmpty()) {
            loanRepository.findAllById(overdueLoanIds).associate { it.id!! to (it.loanCode ?: "") }
        } else emptyMap()
        // Pull display names for assignees that aren't already in the leaderboard's userMap.
        val overdueAssigneeIds = overdueOpen.mapNotNull { it.assignedTo }.distinct().filter { it !in userMap }
        val supplementaryUserMap = if (overdueAssigneeIds.isNotEmpty()) {
            userRepository.findAllById(overdueAssigneeIds).associate { it.id!! to "${it.firstName ?: ""} ${it.lastName ?: ""}".trim() }
        } else emptyMap()
        val mostOverdue = overdueOpen
            .sortedByDescending { java.time.temporal.ChronoUnit.DAYS.between(it.dueDate, today) }
            .take(20)
            .map { task ->
                com.credilink.dto.response.OverdueTaskResponse(
                    id = task.id?.toString() ?: "",
                    title = task.title ?: "",
                    loanCode = task.loanId?.let { loanCodeMap[it] }?.takeIf { it.isNotBlank() },
                    daysOverdue = java.time.temporal.ChronoUnit.DAYS.between(task.dueDate, today),
                    priority = task.priority.name,
                    category = task.category?.name?.lowercase(),
                    assigneeName = task.assignedTo?.let { uid -> userMap[uid] ?: supplementaryUserMap[uid] },
                )
            }

        // ── Previous-window overdue count — for the trend delta on Currently Overdue.
        //    Counts open tasks at (today - windowSpan) that were overdue then, using current
        //    state as a proxy (we don't store historical overdue snapshots). Acceptable
        //    approximation: tasks created before the prior anchor that have since been closed
        //    won't appear; tasks created after won't either. Captures the directional signal.
        val priorAnchor = today.minusDays(daySpan.toLong())
        val previousOverdueCount = allTasks.count { t ->
            t.createdAt != null
                && t.createdAt!!.atZone(java.time.ZoneOffset.UTC).toLocalDate().isBefore(priorAnchor)
                && t.dueDate != null
                && t.dueDate!!.isBefore(priorAnchor)
                // open at the prior anchor: either still open, or completed after the anchor
                && (t.status.name in listOf("OPEN", "IN_PROGRESS", "PENDING")
                    || (t.completedAt != null && !t.completedAt!!.isBefore(priorAnchor.atStartOfDay(java.time.ZoneOffset.UTC).toInstant())))
        }.toLong()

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
            previousOverdueCount = previousOverdueCount,
            throughput = throughput,
            assigneeLeaderboard = leaderboard,
            tasksByCategory = tasksByCategory,
            mostOverdueTasks = mostOverdue,
            medianTurnaroundDays = medianTurnaround,
            completionMix = com.credilink.dto.response.CompletionMixResponse(auto = autoCount, manual = manualCount),
        )

        return ResponseEntity.ok(ApiResponse(data = response, message = "Success", status = 200))
    }
}
