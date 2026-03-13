package com.credilink.service

import com.credilink.dto.response.*
import com.credilink.entity.Loan
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.mapper.toResponse
import com.credilink.repository.InvestorRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.RepaymentScheduleRepository
import org.springframework.data.domain.PageRequest
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID

@Service
class DashboardService(
    private val investorRepository: InvestorRepository,
    private val loanRepository: LoanRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository
) {

    companion object {
        /** Statuses that represent active obligations and should contribute to dashboard metrics. */
        val METRIC_STATUSES = listOf(LoanStatus.ACTIVE, LoanStatus.MATURED, LoanStatus.DEFAULTED, LoanStatus.RESTRUCTURED)
    }

    @Transactional(readOnly = true)
    fun getAdminDashboard(tenantId: UUID): AdminDashboardResponse {
        val today = LocalDate.now()
        val allLoans = loanRepository.findByTenantIdAndStatusInWithInvestor(tenantId, METRIC_STATUSES)

        return AdminDashboardResponse(
            kpis = buildKpis(tenantId, allLoans, today),
            cashFlowForecast = buildCashFlowForecast(tenantId, allLoans, today),
            maturingSoon = buildMaturingSoon(allLoans, today),
            statusBreakdown = buildStatusBreakdown(allLoans, today),
            interestModelMix = buildInterestModelMix(allLoans),
            overdueSeverity = buildOverdueSeverity(allLoans, today),
            investorConcentration = buildInvestorConcentration(allLoans),
            collectionRate = buildCollectionRate(tenantId),
            totalInterestCost = buildInterestCost(tenantId, allLoans),
            renewalCandidates = buildRenewalCandidates(tenantId, allLoans, today),
            healthScore = buildHealthScore(tenantId, allLoans, today),
            portfolioTiming = buildPortfolioTiming(allLoans, today)
        )
    }

    @Transactional(readOnly = true)
    fun getLoanOfficerDashboard(tenantId: UUID, userId: UUID): LoanOfficerDashboardResponse {
        val myTotalLoans = loanRepository.countByTenantIdAndCreatedBy(tenantId, userId)
        val myActiveLoans = loanRepository.countByTenantIdAndCreatedByAndStatusNot(tenantId, userId, LoanStatus.CLOSED)
        val myOverdueLoans = 0L
        val myCollectionRate = calculateCollectionRate(tenantId)
        val recentLoansPage = loanRepository.findByTenantIdAndCreatedByOrderByCreatedAtDesc(
            tenantId, userId, PageRequest.of(0, 5)
        )
        val recentLoans = recentLoansPage.content.map { it.toResponse() }

        return LoanOfficerDashboardResponse(
            myActiveLoans = myActiveLoans,
            myTotalLoans = myTotalLoans,
            myOverdueLoans = myOverdueLoans,
            myCollectionRate = myCollectionRate,
            recentLoans = recentLoans
        )
    }

    // ── KPIs (M-01, M-02, M-05, M-07) ──

    private fun buildKpis(tenantId: UUID, allLoans: List<Loan>, today: LocalDate): DashboardKpis {
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val investorCount = investorRepository.countByTenantId(tenantId)

        val overdueLoans = allLoans.filter { it.maturityDate != null && it.maturityDate!!.isBefore(today) }
        val overdueAmount = overdueLoans.sumOf { it.maturityAmount ?: it.principalAmount ?: BigDecimal.ZERO }

        val monthStart = today.withDayOfMonth(1)
        val monthEnd = today.withDayOfMonth(today.lengthOfMonth())
        val dueThisMonth = repaymentScheduleRepository.sumExpectedAmountByTenantIdAndStatusAndDueDateBetween(
            tenantId, RepaymentStatus.PENDING, monthStart, monthEnd
        ) ?: BigDecimal.ZERO
        val dueThisMonthCount = repaymentScheduleRepository.countByTenantIdAndStatusAndDueDateBetween(
            tenantId, RepaymentStatus.PENDING, monthStart, monthEnd
        ).toLong()

        val blendedRate = if (totalPrincipal > BigDecimal.ZERO) {
            val weightedSum = allLoans.sumOf { loan ->
                val rate = loan.effectiveRate ?: BigDecimal.ZERO
                val principal = loan.principalAmount ?: BigDecimal.ZERO
                rate.multiply(principal)
            }
            weightedSum.divide(totalPrincipal, 6, RoundingMode.HALF_UP).toDouble() * 100.0
        } else 0.0

        return DashboardKpis(
            overdueAmount = overdueAmount,
            overdueCount = overdueLoans.size.toLong(),
            dueThisMonth = dueThisMonth,
            dueThisMonthCount = dueThisMonthCount,
            totalPrincipal = totalPrincipal,
            activeLoanCount = allLoans.size.toLong(),
            investorCount = investorCount,
            blendedEffectiveRate = blendedRate
        )
    }

    // ── Cash Flow Forecast (M-06) ──

    private fun buildCashFlowForecast(tenantId: UUID, allLoans: List<Loan>, today: LocalDate): List<ForecastBand> {
        data class Band(val label: String, val start: LocalDate, val end: LocalDate)

        val bands = listOf(
            Band("Next 30 days", today, today.plusDays(30)),
            Band("31 – 60 days", today.plusDays(31), today.plusDays(60)),
            Band("61 – 90 days", today.plusDays(61), today.plusDays(90))
        )

        return bands.map { band ->
            val amount = repaymentScheduleRepository.sumExpectedAmountByTenantIdAndStatusAndDueDateBetween(
                tenantId, RepaymentStatus.PENDING, band.start, band.end
            ) ?: BigDecimal.ZERO
            val count = repaymentScheduleRepository.countByTenantIdAndStatusAndDueDateBetween(
                tenantId, RepaymentStatus.PENDING, band.start, band.end
            )

            val bulletMaturities = allLoans
                .filter { loan ->
                    isBulletModel(loan.interestModel) &&
                    loan.maturityDate != null &&
                    !loan.maturityDate!!.isBefore(band.start) &&
                    !loan.maturityDate!!.isAfter(band.end)
                }
                .map { loan ->
                    BulletMaturity(
                        loanCode = loan.loanCode ?: "",
                        maturityAmount = loan.maturityAmount ?: loan.principalAmount ?: BigDecimal.ZERO
                    )
                }

            ForecastBand(
                label = band.label,
                amount = amount,
                count = count,
                bulletMaturities = bulletMaturities
            )
        }
    }

    // ── Maturing Soon (M-03) ──

    private fun buildMaturingSoon(allLoans: List<Loan>, today: LocalDate): List<MaturityBand> {
        data class Band(val label: String, val minDays: Long, val maxDays: Long)

        val bands = listOf(
            Band("Within 30 days", 0, 30),
            Band("31 – 60 days", 31, 60),
            Band("61 – 90 days", 61, 90)
        )

        return bands.map { band ->
            val loans = allLoans
                .filter { loan ->
                    loan.maturityDate != null && loan.status != LoanStatus.CLOSED &&
                    run {
                        val days = ChronoUnit.DAYS.between(today, loan.maturityDate!!)
                        days in band.minDays..band.maxDays
                    }
                }
                .sortedBy { ChronoUnit.DAYS.between(today, it.maturityDate!!) }
                .map { loan ->
                    val days = ChronoUnit.DAYS.between(today, loan.maturityDate!!).toInt()
                    MaturityLoan(
                        loanCode = loan.loanCode ?: "",
                        investorName = investorName(loan),
                        maturityAmount = loan.maturityAmount ?: loan.principalAmount ?: BigDecimal.ZERO,
                        daysRemaining = days,
                        isBullet = isBulletModel(loan.interestModel)
                    )
                }

            MaturityBand(label = band.label, loans = loans)
        }
    }

    // ── Status Breakdown (M-10) ──

    private fun buildStatusBreakdown(allLoans: List<Loan>, today: LocalDate): List<StatusSegment> {
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val overdue = allLoans.filter { it.maturityDate != null && it.maturityDate!!.isBefore(today) }
        val active = allLoans.filter { it.maturityDate == null || !it.maturityDate!!.isBefore(today) }

        val overdueTotal = overdue.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val activeTotal = active.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        return listOf(
            StatusSegment(
                status = "Active",
                loanCount = active.size,
                principalTotal = activeTotal,
                percentage = if (totalPrincipal > BigDecimal.ZERO) activeTotal.multiply(BigDecimal(100)).divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt() else 0
            ),
            StatusSegment(
                status = "Overdue",
                loanCount = overdue.size,
                principalTotal = overdueTotal,
                percentage = if (totalPrincipal > BigDecimal.ZERO) overdueTotal.multiply(BigDecimal(100)).divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt() else 0
            )
        )
    }

    // ── Interest Model Mix (M-12) ──

    private fun buildInterestModelMix(allLoans: List<Loan>): List<ModelSegment> {
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        return allLoans
            .groupBy { it.interestModel }
            .map { (model, loans) ->
                val principal = loans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
                ModelSegment(
                    model = model?.name ?: "UNKNOWN",
                    loanCount = loans.size,
                    principalTotal = principal,
                    percentage = if (totalPrincipal > BigDecimal.ZERO) principal.multiply(BigDecimal(100)).divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt() else 0
                )
            }
    }

    // ── Overdue Severity (M-09) ──

    private fun buildOverdueSeverity(allLoans: List<Loan>, today: LocalDate): List<OverdueLoan> {
        return allLoans
            .filter { it.maturityDate != null && it.maturityDate!!.isBefore(today) }
            .map { loan ->
                val daysOverdue = ChronoUnit.DAYS.between(loan.maturityDate!!, today).toInt()
                OverdueLoan(
                    loanCode = loan.loanCode ?: "",
                    interestModel = loan.interestModel?.name ?: "UNKNOWN",
                    maturityAmount = loan.maturityAmount ?: loan.principalAmount ?: BigDecimal.ZERO,
                    daysOverdue = daysOverdue,
                    severity = when {
                        daysOverdue > 30 -> "ESCALATE"
                        daysOverdue > 14 -> "DANGER"
                        else -> "WARNING"
                    }
                )
            }
            .sortedByDescending { it.daysOverdue }
            .take(10)
    }

    // ── Investor Concentration (M-11) ──

    private fun buildInvestorConcentration(allLoans: List<Loan>): List<InvestorExposure> {
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        return allLoans
            .groupBy { it.investor?.id }
            .map { (_, loans) ->
                val principal = loans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
                val name = investorName(loans.first())
                InvestorExposure(
                    investorName = name,
                    principalTotal = principal,
                    percentage = if (totalPrincipal > BigDecimal.ZERO) principal.multiply(BigDecimal(100)).divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt() else 0
                )
            }
            .sortedByDescending { it.principalTotal }
    }

    // ── Collection Rate (M-04) ──

    private fun buildCollectionRate(tenantId: UUID): CollectionRateMetric {
        val totalRepayments = repaymentScheduleRepository.countByTenantId(tenantId)
        if (totalRepayments == 0L) {
            return CollectionRateMetric(rate = null, activated = false)
        }
        val paidRepayments = repaymentScheduleRepository.countByTenantIdAndStatus(tenantId, RepaymentStatus.PAID)
        val rate = (paidRepayments.toDouble() / totalRepayments.toDouble()) * 100.0
        return CollectionRateMetric(rate = rate, activated = paidRepayments > 0)
    }

    // ── Total Interest Cost (M-08) ──

    private fun buildInterestCost(tenantId: UUID, allLoans: List<Loan>): InterestCostMetric {
        val totalInterest = allLoans.sumOf { it.totalInterest ?: BigDecimal.ZERO }
        val paidAmount = repaymentScheduleRepository.sumActualAmountPaidByTenantIdAndStatus(
            tenantId, RepaymentStatus.PAID
        ) ?: BigDecimal.ZERO

        val hasPaidRepayments = paidAmount > BigDecimal.ZERO

        return if (hasPaidRepayments) {
            val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
            val interestPaid = if (paidAmount > totalPrincipal) paidAmount.subtract(totalPrincipal) else BigDecimal.ZERO
            InterestCostMetric(
                totalInterest = totalInterest,
                interestAccrued = interestPaid,
                interestRemaining = totalInterest.subtract(interestPaid).max(BigDecimal.ZERO),
                activated = true
            )
        } else {
            InterestCostMetric(
                totalInterest = totalInterest,
                interestAccrued = null,
                interestRemaining = null,
                activated = false
            )
        }
    }

    // ── Renewal Candidates (M-13) ──

    private fun buildRenewalCandidates(tenantId: UUID, allLoans: List<Loan>, today: LocalDate): List<RenewalCandidate> {
        val candidates = allLoans.filter { loan ->
            loan.status == LoanStatus.ACTIVE &&
            loan.maturityDate != null &&
            run {
                val days = ChronoUnit.DAYS.between(today, loan.maturityDate!!)
                days in 0..60
            }
        }

        if (candidates.isEmpty()) return emptyList()

        val loanIds = candidates.mapNotNull { it.id }
        val collectionRates = if (loanIds.isNotEmpty()) {
            repaymentScheduleRepository.countTotalAndPaidByTenantIdAndLoanIds(tenantId, loanIds, today)
                .associate { row ->
                    val loanId = row[0] as UUID
                    val total = (row[1] as Long).toDouble()
                    val paid = (row[2] as Long).toDouble()
                    loanId to if (total > 0) (paid / total) * 100.0 else null
                }
        } else emptyMap()

        return candidates
            .sortedBy { ChronoUnit.DAYS.between(today, it.maturityDate!!) }
            .map { loan ->
                RenewalCandidate(
                    loanCode = loan.loanCode ?: "",
                    investorName = investorName(loan),
                    principalAmount = loan.principalAmount ?: BigDecimal.ZERO,
                    daysToMaturity = ChronoUnit.DAYS.between(today, loan.maturityDate!!).toInt(),
                    collectionRate = collectionRates[loan.id]
                )
            }
    }

    // ── Health Score (M-14) ──

    private fun buildHealthScore(tenantId: UUID, allLoans: List<Loan>, today: LocalDate): HealthScoreMetric {
        // No active loans in the portfolio — nothing to score
        if (allLoans.isEmpty()) {
            return HealthScoreMetric(
                score = 0,
                label = "No active loans",
                isPartial = true,
                components = HealthScoreComponents(
                    collectionRateScore = null,
                    nonOverdueScore = 0.0,
                    onTimeMaturityScore = null
                )
            )
        }

        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val overduePrincipal = allLoans
            .filter { it.maturityDate != null && it.maturityDate!!.isBefore(today) }
            .sumOf { it.principalAmount ?: BigDecimal.ZERO }

        val nonOverdueScore = if (totalPrincipal > BigDecimal.ZERO) {
            (BigDecimal.ONE.subtract(overduePrincipal.divide(totalPrincipal, 6, RoundingMode.HALF_UP))).toDouble() * 100.0
        } else 0.0

        val collectionRateMetric = buildCollectionRate(tenantId)
        val collectionRateScore = collectionRateMetric.rate?.let { minOf(it, 100.0) }

        // on_time_maturity: placeholder — null until loans have matured and been settled
        val onTimeMaturityScore: Double? = null

        val isPartial = collectionRateScore == null
        val score = if (isPartial) {
            // partial: only nonOverdueScore contributes (weight 0.40)
            (nonOverdueScore * 0.40).toInt()
        } else {
            ((collectionRateScore!! * 0.40) + (nonOverdueScore * 0.40) + ((onTimeMaturityScore ?: 100.0) * 0.20)).toInt()
        }

        val label = when {
            score >= 85 -> "Healthy"
            score >= 70 -> "Watch"
            else -> "Action needed"
        }

        return HealthScoreMetric(
            score = score,
            label = label,
            isPartial = isPartial,
            components = HealthScoreComponents(
                collectionRateScore = collectionRateScore,
                nonOverdueScore = nonOverdueScore,
                onTimeMaturityScore = onTimeMaturityScore
            )
        )
    }

    // ── Portfolio Timing ──

    private fun buildPortfolioTiming(allLoans: List<Loan>, today: LocalDate): PortfolioTimingMetric {
        if (allLoans.isEmpty()) {
            return PortfolioTimingMetric(
                weightedAvgDaysRun = 0,
                weightedAvgDaysToMaturity = 0,
                oldestDisbursement = null,
                nearestMaturity = null,
                activeLoanCount = 0
            )
        }

        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        // Weighted average days run = SUM(principal × daysRun) / SUM(principal)
        val weightedDaysRun = allLoans.sumOf { loan ->
            val principal = loan.principalAmount ?: BigDecimal.ZERO
            val daysRun = if (loan.disbursementDate != null) {
                ChronoUnit.DAYS.between(loan.disbursementDate!!, today).coerceAtLeast(0)
            } else 0L
            principal.multiply(BigDecimal(daysRun))
        }

        // Weighted average days to maturity = SUM(principal × daysToMaturity) / SUM(principal)
        val weightedDaysToMaturity = allLoans.sumOf { loan ->
            val principal = loan.principalAmount ?: BigDecimal.ZERO
            val daysToMat = if (loan.maturityDate != null) {
                ChronoUnit.DAYS.between(today, loan.maturityDate!!)  // can be negative if overdue
            } else 0L
            principal.multiply(BigDecimal(daysToMat))
        }

        val avgDaysRun = if (totalPrincipal > BigDecimal.ZERO) {
            weightedDaysRun.divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt()
        } else 0

        val avgDaysToMaturity = if (totalPrincipal > BigDecimal.ZERO) {
            weightedDaysToMaturity.divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt()
        } else 0

        val oldestDisbursement = allLoans
            .mapNotNull { it.disbursementDate }
            .minOrNull()
            ?.toString()

        val nearestMaturity = allLoans
            .filter { it.maturityDate != null && !it.maturityDate!!.isBefore(today) }
            .mapNotNull { it.maturityDate }
            .minOrNull()
            ?.toString()

        return PortfolioTimingMetric(
            weightedAvgDaysRun = avgDaysRun,
            weightedAvgDaysToMaturity = avgDaysToMaturity,
            oldestDisbursement = oldestDisbursement,
            nearestMaturity = nearestMaturity,
            activeLoanCount = allLoans.size
        )
    }

    // ── Helpers ──

    private fun calculateCollectionRate(tenantId: UUID): Double {
        val totalRepayments = repaymentScheduleRepository.countByTenantId(tenantId)
        if (totalRepayments == 0L) return 0.0
        val paidRepayments = repaymentScheduleRepository.countByTenantIdAndStatus(tenantId, RepaymentStatus.PAID)
        return (paidRepayments.toDouble() / totalRepayments.toDouble()) * 100.0
    }

    private fun isBulletModel(model: InterestModel?): Boolean {
        return model == InterestModel.COMPOUNDED_BULLET || model == InterestModel.NON_COMPOUND_BULLET
    }

    private fun investorName(loan: Loan): String {
        val investor = loan.investor ?: return "Unknown"
        return listOfNotNull(investor.surname, investor.firstName).joinToString(", ").ifEmpty { "Unknown" }
    }
}
