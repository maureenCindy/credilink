package com.credilink.service

import com.credilink.dto.response.*
import com.credilink.entity.Loan
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskStatus
import com.credilink.mapper.toResponse
import com.credilink.permission.ResponseShaper
import com.credilink.repository.InvestorRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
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
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val taskRepository: TaskRepository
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
            statusBreakdown = buildStatusBreakdown(allLoans),
            interestModelMix = buildInterestModelMix(allLoans),
            overdueSeverity = buildOverdueSeverity(tenantId, allLoans, today),
            investorConcentration = buildInvestorConcentration(allLoans),
            collectionRate = buildCollectionRate(tenantId, today),
            totalInterestCost = buildInterestCost(tenantId, allLoans),
            renewalCandidates = buildRenewalCandidates(tenantId, allLoans, today),
            healthScore = buildHealthScore(tenantId, allLoans, today),
            portfolioTiming = buildPortfolioTiming(allLoans, today)
        )
    }

    @Transactional(readOnly = true)
    fun getLoanOfficerDashboard(tenantId: UUID, userId: UUID, masker: ResponseShaper = ResponseShaper.OWNER_BYPASS): LoanOfficerDashboardResponse {
        val myTotalLoans = loanRepository.countByTenantIdAndCreatedBy(tenantId, userId)
        val myActiveLoans = loanRepository.countByTenantIdAndCreatedByAndStatusNot(tenantId, userId, LoanStatus.CLOSED)
        val myOverdueLoans = 0L
        val myCollectionRate = calculateCollectionRate(tenantId)
        val recentLoansPage = loanRepository.findByTenantIdAndCreatedByOrderByCreatedAtDesc(
            tenantId, userId, PageRequest.of(0, 5)
        )
        val recentLoans = recentLoansPage.content.map { it.toResponse(masker = masker) }

        return LoanOfficerDashboardResponse(
            myActiveLoans = myActiveLoans,
            myTotalLoans = myTotalLoans,
            myOverdueLoans = myOverdueLoans,
            myCollectionRate = myCollectionRate,
            recentLoans = recentLoans
        )
    }

    @Transactional(readOnly = true)
    fun getStaffDashboard(
        tenantId: UUID,
        userId: UUID,
        userGroupIds: List<UUID>,
        enabledEntities: Set<String>,
        masker: ResponseShaper = ResponseShaper.OWNER_BYPASS
    ): StaffDashboardResponse {
        val today = LocalDate.now()
        val openStatuses = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)

        // ── Tasks section (always built if tasks enabled) ──
        val tasks = if ("tasks" in enabledEntities) {
            var myOpen = taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.OPEN)
            var myInProgress = taskRepository.countLeafTasksByAssignedToAndTenantIdAndStatus(userId, tenantId, TaskStatus.IN_PROGRESS)
            var myOverdue = taskRepository.countByAssignedToAndTenantIdAndStatusInAndDueDateBefore(userId, tenantId, openStatuses, today)
            var dueSoon = taskRepository.countByAssignedToAndTenantIdAndStatusInAndDueDateBetween(userId, tenantId, openStatuses, today, today.plusDays(7))

            if (userGroupIds.isNotEmpty()) {
                myOpen += taskRepository.countLeafTasksByAssignedGroupIdInAndTenantIdAndStatus(userGroupIds, tenantId, TaskStatus.OPEN)
                myInProgress += taskRepository.countLeafTasksByAssignedGroupIdInAndTenantIdAndStatus(userGroupIds, tenantId, TaskStatus.IN_PROGRESS)
                myOverdue += taskRepository.countByAssignedGroupIdInAndTenantIdAndStatusInAndDueDateBefore(userGroupIds, tenantId, openStatuses, today)
                dueSoon += taskRepository.countByAssignedGroupIdInAndTenantIdAndStatusInAndDueDateBetween(userGroupIds, tenantId, openStatuses, today, today.plusDays(7))
            }

            val upcoming = taskRepository.findByAssignedToAndTenantIdAndStatusInOrderByDueDateAsc(
                userId, tenantId, openStatuses, PageRequest.of(0, 5)
            ).content.map {
                StaffTaskItem(
                    id = it.id.toString(),
                    title = it.title ?: "",
                    status = it.status.name,
                    priority = it.priority.name,
                    dueDate = it.dueDate?.toString(),
                    category = it.category?.name
                )
            }

            StaffTaskSection(
                myOpen = myOpen,
                myInProgress = myInProgress,
                myOverdue = myOverdue,
                dueSoon = dueSoon,
                upcomingTasks = upcoming
            )
        } else null

        // ── Loans section ──
        val loans = if ("loans" in enabledEntities) {
            val myTotalLoans = loanRepository.countByTenantIdAndCreatedBy(tenantId, userId)
            val myActiveLoans = loanRepository.countByTenantIdAndCreatedByAndStatusNot(tenantId, userId, LoanStatus.CLOSED)
            val recentLoans = loanRepository.findByTenantIdAndCreatedByOrderByCreatedAtDesc(
                tenantId, userId, PageRequest.of(0, 5)
            ).content.map { it.toResponse(masker = masker) }

            StaffLoanSection(
                myActiveLoans = myActiveLoans,
                myTotalLoans = myTotalLoans,
                recentLoans = recentLoans
            )
        } else null

        // ── Repayments section ──
        val repayments = if ("repayments" in enabledEntities) {
            val overdueStatuses = listOf(RepaymentStatus.PENDING, RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
            val overdueAmount = repaymentScheduleRepository.sumUnpaidAmountByTenantIdAndStatusInAndDueDateBefore(
                tenantId, overdueStatuses, today
            ) ?: BigDecimal.ZERO
            val overdueCount = repaymentScheduleRepository.countByTenantIdAndStatusInAndDueDateBefore(
                tenantId, overdueStatuses, today
            )
            val weekEnd = today.plusDays(7)
            val dueThisWeekAmount = repaymentScheduleRepository.sumExpectedAmountByTenantIdAndStatusAndDueDateBetween(
                tenantId, RepaymentStatus.PENDING, today, weekEnd
            ) ?: BigDecimal.ZERO
            val dueThisWeek = repaymentScheduleRepository.countByTenantIdAndStatusAndDueDateBetween(
                tenantId, RepaymentStatus.PENDING, today, weekEnd
            ).toLong()

            StaffRepaymentSection(
                overdueCount = overdueCount,
                overdueAmount = overdueAmount,
                dueThisWeek = dueThisWeek,
                dueThisWeekAmount = dueThisWeekAmount
            )
        } else null

        // ── Investors section ──
        val investors = if ("investors" in enabledEntities) {
            StaffInvestorSection(
                totalInvestors = investorRepository.countByTenantId(tenantId)
            )
        } else null

        return StaffDashboardResponse(
            tasks = tasks,
            loans = loans,
            repayments = repayments,
            investors = investors
        )
    }

    // ── KPIs (M-01, M-02, M-05, M-07) ──

    private fun buildKpis(tenantId: UUID, allLoans: List<Loan>, today: LocalDate): DashboardKpis {
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val investorCount = investorRepository.countByTenantId(tenantId)

        // Overdue amount: sum unpaid amounts (expectedAmount - actualAmountPaid) for past-due entries
        // Include PENDING (scheduler may not have flipped status yet), OVERDUE, and PARTIAL
        val overdueStatuses = listOf(RepaymentStatus.PENDING, RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
        val overdueAmount = repaymentScheduleRepository.sumUnpaidAmountByTenantIdAndStatusInAndDueDateBefore(
            tenantId, overdueStatuses, today
        ) ?: BigDecimal.ZERO
        val overdueCount = repaymentScheduleRepository.countByTenantIdAndStatusInAndDueDateBefore(
            tenantId, overdueStatuses, today
        )

        val monthEnd = today.withDayOfMonth(today.lengthOfMonth())
        // "Due this month" = PENDING entries from today onwards (past-due ones are counted as overdue)
        val dueThisMonth = repaymentScheduleRepository.sumExpectedAmountByTenantIdAndStatusAndDueDateBetween(
            tenantId, RepaymentStatus.PENDING, today, monthEnd
        ) ?: BigDecimal.ZERO
        val dueThisMonthCount = repaymentScheduleRepository.countByTenantIdAndStatusAndDueDateBetween(
            tenantId, RepaymentStatus.PENDING, today, monthEnd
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
            overdueCount = overdueCount,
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

    private fun buildStatusBreakdown(allLoans: List<Loan>): List<StatusSegment> {
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        val statusLabels = mapOf(
            LoanStatus.ACTIVE to "Active",
            LoanStatus.MATURED to "Matured",
            LoanStatus.DEFAULTED to "Defaulted",
            LoanStatus.RESTRUCTURED to "Restructured"
        )

        return allLoans
            .groupBy { it.status }
            .mapNotNull { (status, loans) ->
                val label = statusLabels[status] ?: return@mapNotNull null
                val principal = loans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
                StatusSegment(
                    status = label,
                    loanCount = loans.size,
                    principalTotal = principal,
                    percentage = if (totalPrincipal > BigDecimal.ZERO) principal.multiply(BigDecimal(100)).divide(totalPrincipal, 0, RoundingMode.HALF_UP).toInt() else 0
                )
            }
            .sortedByDescending { it.principalTotal }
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

    private fun buildOverdueSeverity(tenantId: UUID, allLoans: List<Loan>, today: LocalDate): List<OverdueLoan> {
        val overdueStatuses = listOf(RepaymentStatus.PENDING, RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
        val overdueSchedules = repaymentScheduleRepository.findByTenantIdAndStatusInAndDueDateBeforeOrderByDueDateAsc(
            tenantId, overdueStatuses, today
        )

        // Group by loan and find the oldest overdue entry + total outstanding per loan
        val loanMap = allLoans.associateBy { it.id }
        return overdueSchedules
            .groupBy { it.loan?.id }
            .mapNotNull { (loanId, schedules) ->
                val loan = loanMap[loanId] ?: return@mapNotNull null
                val oldestDue = schedules.minOf { it.dueDate!! }
                val daysOverdue = ChronoUnit.DAYS.between(oldestDue, today).toInt()
                val totalOutstanding = schedules.sumOf { (it.expectedAmount ?: BigDecimal.ZERO).subtract(it.actualAmountPaid ?: BigDecimal.ZERO) }
                OverdueLoan(
                    loanCode = loan.loanCode ?: "",
                    interestModel = loan.interestModel?.name ?: "UNKNOWN",
                    maturityAmount = totalOutstanding,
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

    private fun buildCollectionRate(tenantId: UUID, today: LocalDate): CollectionRateMetric {
        // Amount-based: total collected vs total expected for schedules due on or before today
        val totalDueAmount = repaymentScheduleRepository.sumExpectedAmountByTenantIdAndDueDateBefore(
            tenantId, today.plusDays(1) // inclusive of today
        ) ?: BigDecimal.ZERO

        if (totalDueAmount <= BigDecimal.ZERO) {
            return CollectionRateMetric(rate = null, activated = false)
        }

        val totalCollected = repaymentScheduleRepository.sumActualAmountPaidByTenantIdAndDueDateBefore(
            tenantId, today.plusDays(1)
        ) ?: BigDecimal.ZERO

        val rate = totalCollected.multiply(BigDecimal(100))
            .divide(totalDueAmount, 2, RoundingMode.HALF_UP)
            .toDouble()
            .coerceAtMost(100.0)

        return CollectionRateMetric(rate = rate, activated = true)
    }

    // ── Total Interest Cost (M-08) ──

    private fun buildInterestCost(@Suppress("UNUSED_PARAMETER") tenantId: UUID, allLoans: List<Loan>): InterestCostMetric {
        val totalInterest = allLoans.sumOf { it.totalInterest ?: BigDecimal.ZERO }

        if (allLoans.isEmpty()) {
            return InterestCostMetric(totalInterest = BigDecimal.ZERO, interestAccrued = null, interestRemaining = null, activated = false)
        }

        // Interest accrued = totalInterest × (elapsedDays / totalDays) for each loan, pro-rated by time
        val today = LocalDate.now()
        var interestAccrued = BigDecimal.ZERO
        var hasActivation = false

        for (loan in allLoans) {
            val loanInterest = loan.totalInterest ?: BigDecimal.ZERO
            if (loanInterest <= BigDecimal.ZERO) continue

            val disbursement = loan.disbursementDate ?: continue
            val maturity = loan.maturityDate ?: continue

            val totalDays = ChronoUnit.DAYS.between(disbursement, maturity).coerceAtLeast(1)
            val elapsedDays = ChronoUnit.DAYS.between(disbursement, today).coerceIn(0, totalDays)

            interestAccrued = interestAccrued.add(
                loanInterest.multiply(BigDecimal(elapsedDays)).divide(BigDecimal(totalDays), 2, RoundingMode.HALF_UP)
            )
            hasActivation = true
        }

        return if (hasActivation) {
            InterestCostMetric(
                totalInterest = totalInterest,
                interestAccrued = interestAccrued,
                interestRemaining = totalInterest.subtract(interestAccrued).max(BigDecimal.ZERO),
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
        if (allLoans.isEmpty()) {
            return HealthScoreMetric(
                score = 0,
                label = "No active loans",
                concerns = listOf("No active loans in the portfolio"),
                components = HealthScoreComponents(
                    collectionRateScore = 0.0,
                    overdueRepaymentScore = 0.0,
                    diversificationScore = 0.0,
                    taskCompletionScore = 0.0
                )
            )
        }

        // 1. Collection Rate (35%) — amount collected vs amount due, for schedules due on or before today
        val loanIds = allLoans.mapNotNull { it.id }
        val allSchedules = if (loanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(loanIds)
        } else emptyList()
        val dueSchedules = allSchedules.filter { it.dueDate != null && !it.dueDate!!.isAfter(today) }
        val totalDueAmount = dueSchedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
        val totalCollectedAmount = dueSchedules.sumOf { it.actualAmountPaid ?: BigDecimal.ZERO }
        val collectionRateScore = if (totalDueAmount > BigDecimal.ZERO) {
            minOf(totalCollectedAmount.multiply(BigDecimal(100)).divide(totalDueAmount, 2, RoundingMode.HALF_UP).toDouble(), 100.0)
        } else 100.0 // nothing due yet = perfect score

        // 2. Overdue Repayments (35%) — % of due amount NOT overdue
        val overdueAmount = dueSchedules
            .filter { it.dueDate!!.isBefore(today) && it.status != RepaymentStatus.PAID && it.status != RepaymentStatus.WAIVED }
            .sumOf { (it.expectedAmount ?: BigDecimal.ZERO).subtract(it.actualAmountPaid ?: BigDecimal.ZERO) }
        val overdueRepaymentScore = if (totalDueAmount > BigDecimal.ZERO) {
            (BigDecimal.ONE.subtract(overdueAmount.divide(totalDueAmount, 6, RoundingMode.HALF_UP))).toDouble() * 100.0
        } else 100.0

        // 3. Portfolio Diversification (15%) — penalize if any single investor has >50% exposure
        val totalPrincipal = allLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val maxInvestorExposure = allLoans
            .groupBy { it.investor?.id }
            .values
            .maxOfOrNull { group -> group.sumOf { it.principalAmount ?: BigDecimal.ZERO } }
            ?: BigDecimal.ZERO
        val maxExposurePct = if (totalPrincipal > BigDecimal.ZERO) {
            maxInvestorExposure.multiply(BigDecimal(100)).divide(totalPrincipal, 2, RoundingMode.HALF_UP).toDouble()
        } else 0.0
        // Diversification: penalize high concentration. Single investor = 0% diversification.
        val diversificationScore = when {
            maxExposurePct <= 25.0 -> 100.0
            maxExposurePct >= 100.0 -> 0.0
            else -> ((100.0 - maxExposurePct) / 75.0) * 100.0
        }

        // 4. Task Completion (15%) — % of due tasks completed on time
        val overdueTaskStatuses = listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)
        val totalDueTasks = taskRepository.countByTenantIdAndStatusInAndDueDateBefore(tenantId, listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS, TaskStatus.COMPLETED), today)
        val overdueTaskCount = taskRepository.countByTenantIdAndStatusInAndDueDateBefore(tenantId, overdueTaskStatuses, today)
        val taskCompletionScore = if (totalDueTasks > 0) {
            ((totalDueTasks - overdueTaskCount).toDouble() / totalDueTasks.toDouble()) * 100.0
        } else 100.0

        // Weighted score
        val score = (
            (collectionRateScore * 0.35) +
            (overdueRepaymentScore * 0.35) +
            (diversificationScore * 0.15) +
            (taskCompletionScore * 0.15)
        ).toInt().coerceIn(0, 100)

        // Build concerns list
        val concerns = mutableListOf<String>()
        if (collectionRateScore < 70) concerns.add("Low collection rate (${collectionRateScore.toBigDecimal().setScale(0, RoundingMode.HALF_UP)}%)")
        if (overdueRepaymentScore < 70) concerns.add("High overdue repayments")
        if (diversificationScore < 70) concerns.add("Concentrated investor exposure (${maxExposurePct.toBigDecimal().setScale(0, RoundingMode.HALF_UP)}% with one investor)")
        if (taskCompletionScore < 70) concerns.add("$overdueTaskCount overdue task${if (overdueTaskCount != 1L) "s" else ""}")

        val label = when {
            score >= 85 -> "Healthy"
            score >= 70 -> if (concerns.isNotEmpty()) "Monitor" else "Monitor"
            else -> "Action needed"
        }

        return HealthScoreMetric(
            score = score,
            label = label,
            concerns = concerns,
            components = HealthScoreComponents(
                collectionRateScore = collectionRateScore.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble(),
                overdueRepaymentScore = overdueRepaymentScore.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble(),
                diversificationScore = diversificationScore.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble(),
                taskCompletionScore = taskCompletionScore.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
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
