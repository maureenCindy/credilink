package com.credilink.service

import com.credilink.dto.response.*
import com.credilink.enums.*
import com.credilink.repository.*
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.temporal.ChronoUnit
import java.util.UUID

@Service
class ReportDataService(
    private val loanRepository: LoanRepository,
    private val lenderRepository: LenderRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val paymentAllocationRepository: PaymentAllocationRepository,
    private val taskRepository: TaskRepository,
    private val userRepository: UserRepository,
    private val auditLogRepository: AuditLogRepository
) {

    companion object {
        val ACTIVE_STATUSES = listOf(LoanStatus.ACTIVE)
        val DISBURSED_STATUSES = listOf(LoanStatus.ACTIVE, LoanStatus.CLOSED)

        /** Payment statuses that count as money actually applied to a schedule entry.
         *  Mirrors PaymentService.computePaidForEntry — keep in sync if that changes. */
        private val APPLIED_PAYMENT_STATUSES = setOf(PaymentStatus.RECORDED, PaymentStatus.VERIFIED)
    }

    /**
     * Build a map of repaymentScheduleId -> total amount applied, summing both legacy
     * 1:1 payments (payment.repaymentScheduleId == entry) and the new payment_allocations
     * rows. We resolve every payment in one batch to avoid N queries inside the loop.
     */
    private fun paidByScheduleId(scheduleIds: Collection<UUID>): Map<UUID, BigDecimal> {
        if (scheduleIds.isEmpty()) return emptyMap()
        val ids = scheduleIds.toSet()
        val legacy = scheduleIds.flatMap { sid ->
            paymentRepository.findByRepaymentScheduleId(sid)
                .filter { it.status in APPLIED_PAYMENT_STATUSES }
                .map { sid to (it.amount ?: BigDecimal.ZERO) }
        }
        val allocations = scheduleIds.flatMap { sid ->
            paymentAllocationRepository.findByRepaymentScheduleId(sid)
                .map { sid to (it.amount ?: BigDecimal.ZERO) }
        }
        return (legacy + allocations)
            .groupingBy { it.first }
            .fold(BigDecimal.ZERO) { acc, (_, amt) -> acc.add(amt) }
            .filterKeys { it in ids }
    }

    // ── Lender Statement ──

    @Transactional(readOnly = true)
    fun getLenderStatement(
        tenantId: UUID,
        lenderId: UUID?,
        dateFrom: LocalDate,
        dateTo: LocalDate,
        portfolioId: UUID? = null,
    ): List<LenderStatementResponse> {
        // Portfolio scoping: when supplied, restrict to that portfolio so a user with read
        // access to portfolio A doesn't see lenders/loans from portfolio B in the same tenant.
        // Filter is in-memory after the existing tenant query so the JSON shape is unchanged.
        val lenders = if (lenderId != null) {
            val byId = lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            val scoped = if (portfolioId != null) byId?.takeIf { it.portfolio?.id == portfolioId } else byId
            listOfNotNull(scoped)
        } else if (portfolioId != null) {
            lenderRepository.findByTenantIdAndPortfolioId(tenantId, portfolioId)
        } else {
            lenderRepository.findByTenantId(tenantId)
        }

        // Batch-fetch all loans for all lenders
        val lenderIds = lenders.mapNotNull { it.id }
        val allLoans = if (lenderIds.isNotEmpty()) {
            loanRepository.findByLenderIdInAndTenantId(lenderIds, tenantId)
                .let { loans -> if (portfolioId != null) loans.filter { it.portfolio?.id == portfolioId } else loans }
        } else emptyList()
        val loansByLender = allLoans.groupBy { it.lender?.id }

        // Batch-fetch all schedules for all loans in one query
        val allLoanIds = allLoans.mapNotNull { it.id }
        val allSchedules = if (allLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(allLoanIds)
        } else emptyList()
        val schedulesByLoan = allSchedules.groupBy { it.loan?.id }

        // Batch-fetch all verified payments for these loans
        val allPayments = if (allLoanIds.isNotEmpty()) {
            paymentRepository.findByLoanIdIn(allLoanIds)
                .filter { it.status == com.credilink.enums.PaymentStatus.VERIFIED }
        } else emptyList()
        val paymentsByLoan = allPayments.groupBy { it.loanId }

        return lenders.map { lender ->
            val loans = loansByLender[lender.id] ?: emptyList()
            val activeLoans = loans.filter { it.status != LoanStatus.DRAFT && it.status != LoanStatus.CLOSED }

            val loanRows = loans.filter { it.status != LoanStatus.DRAFT }.map { loan ->
                val schedules = schedulesByLoan[loan.id] ?: emptyList()
                val payments = paymentsByLoan[loan.id] ?: emptyList()

                // Sum verified payments for this loan
                val totalRepaid = payments.sumOf { it.amount ?: BigDecimal.ZERO }
                // Outstanding = maturity amount (or total expected) - repaid
                val totalExpected = loan.maturityAmount ?: schedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
                val outstanding = (totalExpected - totalRepaid).coerceAtLeast(BigDecimal.ZERO)

                val nextDue = schedules
                    .filter { it.status == RepaymentStatus.PENDING || it.status == RepaymentStatus.OVERDUE || it.status == RepaymentStatus.PARTIAL }
                    .filter { it.dueDate != null && !it.dueDate!!.isBefore(dateFrom) }
                    .minByOrNull { it.dueDate ?: LocalDate.MAX }

                LenderStatementLoan(
                    loanCode = loan.loanCode ?: "",
                    loanId = loan.id.toString(),
                    status = loan.status.name,
                    currency = loan.currency ?: "",
                    principal = loan.principalAmount ?: BigDecimal.ZERO,
                    interestRate = loan.interestRate ?: BigDecimal.ZERO,
                    disbursementDate = loan.disbursementDate?.toString(),
                    maturityDate = loan.maturityDate?.toString(),
                    totalRepaid = totalRepaid,
                    outstanding = outstanding,
                    nextDueDate = nextDue?.dueDate?.toString(),
                    nextDueAmount = nextDue?.expectedAmount
                )
            }

            val totalFunded = loanRows.sumOf { it.principal }
            val totalRepaid = loanRows.sumOf { it.totalRepaid }
            val totalOutstanding = loanRows.sumOf { it.outstanding }

            // Repayment rate: % of due schedules that are PAID
            val lenderSchedules = loans.flatMap { loan -> schedulesByLoan[loan.id] ?: emptyList() }
            val dueSchedules = lenderSchedules.filter { it.dueDate?.let { d -> !d.isAfter(dateTo) } ?: false }
            val paidCount = dueSchedules.count { it.status == RepaymentStatus.PAID }
            val repaymentRate = if (dueSchedules.isNotEmpty()) (paidCount.toDouble() / dueSchedules.size * 100) else 0.0

            LenderStatementResponse(
                lenderName = "${lender.firstName} ${lender.surname}",
                lenderCode = lender.lenderCode ?: "",
                periodFrom = dateFrom.toString(),
                periodTo = dateTo.toString(),
                summary = LenderStatementSummary(
                    totalFunded = totalFunded,
                    totalRepaid = totalRepaid,
                    totalOutstanding = totalOutstanding,
                    activeLoans = activeLoans.size,
                    onTimeRate = repaymentRate.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
                ),
                loans = loanRows
            )
        }
    }

    // ── Portfolio Summary ──

    @Transactional(readOnly = true)
    fun getPortfolioSummary(tenantId: UUID, portfolioId: UUID? = null): PortfolioSummaryResponse {
        // In-memory portfolio filter on the existing tenant-scoped query — preferred over
        // adding yet another repository signature for a single preview endpoint.
        val loans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, ACTIVE_STATUSES)
            .let { if (portfolioId != null) it.filter { l -> l.portfolio?.id == portfolioId } else it }
        val totalExposure = loans.sumOf { it.principalAmount ?: BigDecimal.ZERO }

        // Batch-fetch all schedules for all loans
        val allLoanIds = loans.mapNotNull { it.id }
        val allSchedules = if (allLoanIds.isNotEmpty()) {
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(allLoanIds)
        } else emptyList()
        val schedulesByLoan = allSchedules.groupBy { it.loan?.id }

        val byLender = loans.groupBy { it.lender?.id }
        val lenderRows = byLender.map { (_, lenderLoans) ->
            val inv = lenderLoans.first().lender ?: throw IllegalStateException("Loan must have an associated lender")
            val exposure = lenderLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
            val exposurePct = if (totalExposure > BigDecimal.ZERO)
                exposure.multiply(BigDecimal(100)).divide(totalExposure, 1, RoundingMode.HALF_UP).toDouble()
            else 0.0

            val schedules = lenderLoans.flatMap { loan -> schedulesByLoan[loan.id] ?: emptyList() }
            val totalRepaid = schedules.sumOf { BigDecimal.ZERO /* actualAmountPaid removed — use payments table */ }
            val outstanding = schedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO /* outstandingBalance removed — using expectedAmount as proxy */ }
            val dueSchedules = schedules.filter { it.dueDate?.let { d -> d <= LocalDate.now() } ?: false }
            val paidOnTime = dueSchedules.count { it.status == RepaymentStatus.PAID }
            val onTimeRate = if (dueSchedules.isNotEmpty()) (paidOnTime.toDouble() / dueSchedules.size * 100) else 100.0

            PortfolioLenderRow(
                lenderName = "${inv.firstName} ${inv.surname}",
                lenderCode = inv.lenderCode ?: "",
                activeLoans = lenderLoans.size,
                totalExposure = exposure,
                exposurePercent = exposurePct,
                totalRepaid = totalRepaid,
                outstanding = outstanding,
                onTimeRate = onTimeRate.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble()
            )
        }.sortedByDescending { it.totalExposure }

        val overallDue = lenderRows.sumOf { it.totalExposure }
        val overallOnTimeRate = if (overallDue > BigDecimal.ZERO) {
            lenderRows.sumOf { it.onTimeRate * it.activeLoans } / lenderRows.sumOf { it.activeLoans }.coerceAtLeast(1)
        } else 100.0

        return PortfolioSummaryResponse(
            totalExposure = totalExposure,
            totalLenders = lenderRows.size,
            activeLoans = loans.size,
            overallOnTimeRate = overallOnTimeRate.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble(),
            lenders = lenderRows
        )
    }

    // ── Repayment Schedule Report ──

    @Transactional(readOnly = true)
    fun getRepaymentScheduleReport(
        tenantId: UUID,
        dateFrom: LocalDate,
        dateTo: LocalDate,
        portfolioId: UUID? = null,
    ): RepaymentScheduleReportResponse {
        val schedules = repaymentScheduleRepository.findByTenantIdAndDueDateBetween(tenantId, dateFrom, dateTo)
            .let { if (portfolioId != null) it.filter { s -> s.loan?.portfolio?.id == portfolioId } else it }
        val paidMap = paidByScheduleId(schedules.mapNotNull { it.id })
        val totalDue = schedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
        val totalPaid = schedules.sumOf { paidMap[it.id] ?: BigDecimal.ZERO }

        val entries = schedules.map { s ->
            val loan = s.loan
            val expected = s.expectedAmount ?: BigDecimal.ZERO
            val paid = s.id?.let { paidMap[it] } ?: BigDecimal.ZERO
            RepaymentScheduleReportRow(
                loanCode = loan?.loanCode ?: "—",
                lenderName = loan?.lender?.let { "${it.firstName} ${it.surname}" } ?: "—",
                periodNumber = s.periodNumber ?: 0,
                dueDate = s.dueDate?.toString() ?: "",
                currency = loan?.currency ?: "",
                expectedAmount = expected,
                actualPaid = paid,
                outstanding = (expected - paid).coerceAtLeast(BigDecimal.ZERO),
                status = s.status.name
            )
        }.sortedBy { it.dueDate }

        return RepaymentScheduleReportResponse(
            totalDue = totalDue,
            totalPaid = totalPaid,
            totalOutstanding = (totalDue - totalPaid).coerceAtLeast(BigDecimal.ZERO),
            entries = entries
        )
    }

    // ── Collections Report ──

    @Transactional(readOnly = true)
    fun getCollectionsReport(
        tenantId: UUID,
        dateFrom: LocalDate,
        dateTo: LocalDate,
        portfolioId: UUID? = null,
    ): CollectionsReportResponse {
        val schedules = repaymentScheduleRepository.findByTenantIdAndDueDateBetween(tenantId, dateFrom, dateTo)
            .let { if (portfolioId != null) it.filter { s -> s.loan?.portfolio?.id == portfolioId } else it }
        val paidMap = paidByScheduleId(schedules.mapNotNull { it.id })
        val totalExpected = schedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
        val totalCollected = schedules.sumOf { paidMap[it.id] ?: BigDecimal.ZERO }
        val shortfall = (totalExpected - totalCollected).coerceAtLeast(BigDecimal.ZERO)
        val collectionRate = if (totalExpected > BigDecimal.ZERO)
            totalCollected.multiply(BigDecimal(100)).divide(totalExpected, 1, RoundingMode.HALF_UP).toDouble()
        else 0.0

        val entries = schedules.map { s ->
            val loan = s.loan
            val expected = s.expectedAmount ?: BigDecimal.ZERO
            val collected = s.id?.let { paidMap[it] } ?: BigDecimal.ZERO
            CollectionsReportRow(
                loanCode = loan?.loanCode ?: "—",
                lenderName = loan?.lender?.let { "${it.firstName} ${it.surname}" } ?: "—",
                currency = loan?.currency ?: "",
                periodNumber = s.periodNumber ?: 0,
                dueDate = s.dueDate?.toString() ?: "",
                expected = expected,
                collected = collected,
                shortfall = (expected - collected).coerceAtLeast(BigDecimal.ZERO),
                status = s.status.name
            )
        }.sortedBy { it.dueDate }

        return CollectionsReportResponse(
            periodFrom = dateFrom.toString(),
            periodTo = dateTo.toString(),
            totalExpected = totalExpected,
            totalCollected = totalCollected,
            shortfall = shortfall,
            collectionRate = collectionRate,
            entries = entries
        )
    }

    // ── Overdue/Aging Report ──

    @Transactional(readOnly = true)
    fun getOverdueAgingReport(tenantId: UUID, portfolioId: UUID? = null): OverdueAgingReportResponse {
        val today = LocalDate.now()
        val overdueSchedules = (repaymentScheduleRepository.findByTenantIdAndStatusAndDueDateBefore(
            tenantId, RepaymentStatus.OVERDUE, today
        ) + repaymentScheduleRepository.findByTenantIdAndStatus(tenantId, RepaymentStatus.PARTIAL).filter {
            it.dueDate?.let { d -> d < today } ?: false
        }).let { if (portfolioId != null) it.filter { s -> s.loan?.portfolio?.id == portfolioId } else it }

        val entries = overdueSchedules.map { s ->
            val loan = s.loan
            val daysOverdue = ChronoUnit.DAYS.between(s.dueDate, today).toInt()
            val bucket = when {
                daysOverdue <= 30 -> "1-30 days"
                daysOverdue <= 60 -> "31-60 days"
                daysOverdue <= 90 -> "61-90 days"
                else -> "90+ days"
            }
            OverdueAgingRow(
                loanCode = loan?.loanCode ?: "—",
                lenderName = loan?.lender?.let { "${it.firstName} ${it.surname}" } ?: "—",
                currency = loan?.currency ?: "",
                dueDate = s.dueDate?.toString() ?: "",
                expectedAmount = s.expectedAmount ?: BigDecimal.ZERO,
                outstanding = s.expectedAmount ?: BigDecimal.ZERO, // proxy until payments-based calc
                daysOverdue = daysOverdue,
                bucket = bucket
            )
        }.sortedByDescending { it.daysOverdue }

        val buckets = listOf("1-30 days", "31-60 days", "61-90 days", "90+ days").map { label ->
            val bucketEntries = entries.filter { it.bucket == label }
            AgingBucket(label, bucketEntries.size, bucketEntries.sumOf { it.outstanding })
        }

        return OverdueAgingReportResponse(
            totalOverdue = entries.sumOf { it.outstanding },
            overdueCount = entries.size,
            buckets = buckets,
            entries = entries
        )
    }

    // ── Loan Book Report ──

    @Transactional(readOnly = true)
    fun getLoanBookReport(tenantId: UUID, status: LoanStatus?, portfolioId: UUID? = null): LoanBookReportResponse {
        val loans = (if (status != null) {
            loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(status))
        } else {
            loanRepository.findByTenantIdAndStatusNotWithLender(tenantId, LoanStatus.DRAFT)
        }).let { if (portfolioId != null) it.filter { l -> l.portfolio?.id == portfolioId } else it }

        val allLoanIds = loans.mapNotNull { it.id }

        // Batch-fetch schedules and payments
        val allSchedules = if (allLoanIds.isNotEmpty())
            repaymentScheduleRepository.findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(allLoanIds) else emptyList()
        val schedulesByLoan = allSchedules.groupBy { it.loan?.id }

        val allPayments = if (allLoanIds.isNotEmpty())
            paymentRepository.findByLoanIdIn(allLoanIds).filter { it.status == PaymentStatus.VERIFIED } else emptyList()
        val paymentsByLoan = allPayments.groupBy { it.loanId }

        var totalOverdue = 0

        val loanRows = loans.map { loan ->
            val schedules = schedulesByLoan[loan.id] ?: emptyList()
            val payments = paymentsByLoan[loan.id] ?: emptyList()

            val totalRepaid = payments.sumOf { it.amount ?: BigDecimal.ZERO }
            val totalExpected = loan.maturityAmount ?: schedules.sumOf { it.expectedAmount ?: BigDecimal.ZERO }
            val outstanding = (totalExpected - totalRepaid).coerceAtLeast(BigDecimal.ZERO)

            val completedPeriods = schedules.count { it.status == RepaymentStatus.PAID }
            val totalPeriods = loan.repaymentPeriods ?: schedules.size
            val remainingPeriods = (totalPeriods - completedPeriods).coerceAtLeast(0)

            val overdueCount = schedules.count { it.status == RepaymentStatus.OVERDUE }
            totalOverdue += overdueCount

            val nextDue = schedules
                .filter { it.status == RepaymentStatus.PENDING || it.status == RepaymentStatus.OVERDUE || it.status == RepaymentStatus.PARTIAL }
                .minByOrNull { it.dueDate ?: LocalDate.MAX }

            LoanBookRow(
                loanCode = loan.loanCode ?: "",
                lenderCode = loan.lender?.lenderCode ?: "—",
                status = loan.status.name,
                currency = loan.currency ?: "",
                principal = loan.principalAmount ?: BigDecimal.ZERO,
                interestRate = loan.interestRate ?: BigDecimal.ZERO,
                monthlyRepayment = loan.monthlyRepayment,
                totalRepaid = totalRepaid,
                outstanding = outstanding,
                disbursementDate = loan.disbursementDate?.toString(),
                maturityDate = loan.maturityDate?.toString(),
                totalPeriods = totalPeriods,
                completedPeriods = completedPeriods,
                remainingPeriods = remainingPeriods,
                nextDueDate = nextDue?.dueDate?.toString(),
                nextDueAmount = nextDue?.expectedAmount
            )
        }

        val statusBreakdown = loanRows.groupBy { it.status }.map { (s, rows) ->
            LoanBookStatusGroup(s, rows.size, rows.sumOf { it.principal })
        }

        val activeCount = loans.count { it.status == LoanStatus.ACTIVE }

        return LoanBookReportResponse(
            totalLoans = loanRows.size,
            totalBorrowed = loanRows.sumOf { it.principal },
            totalRepaid = loanRows.sumOf { it.totalRepaid },
            totalOutstanding = loanRows.sumOf { it.outstanding },
            activeLoans = activeCount,
            overduePayments = totalOverdue,
            statusBreakdown = statusBreakdown,
            loans = loanRows
        )
    }

    // ── Payment History Report ──

    @Transactional(readOnly = true)
    fun getPaymentHistoryReport(
        tenantId: UUID,
        dateFrom: LocalDate,
        dateTo: LocalDate,
        portfolioId: UUID? = null,
    ): PaymentHistoryReportResponse {
        val rawPayments = paymentRepository.findByTenantIdAndPaymentDateBetween(tenantId, dateFrom, dateTo)

        // Batch-fetch loans first so we can portfolio-filter the payment list. We have to
        // resolve the loan→portfolio link before filtering payments since Payment doesn't
        // store portfolioId directly.
        val loanIds = rawPayments.mapNotNull { it.loanId }.distinct()
        val loanMap = if (loanIds.isNotEmpty()) {
            loanRepository.findAllById(loanIds).associateBy { it.id!! }
        } else emptyMap()

        val payments = if (portfolioId != null) {
            rawPayments.filter { p -> p.loanId?.let { loanMap[it]?.portfolio?.id } == portfolioId }
        } else rawPayments
        val userIds = payments.mapNotNull { it.recordedBy }.distinct()
        val userMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()

        val rows = payments.map { p ->
            val loan = p.loanId?.let { loanMap[it] }
            PaymentHistoryRow(
                paymentDate = p.paymentDate?.toString() ?: "",
                loanCode = loan?.loanCode ?: "—",
                lenderName = loan?.lender?.let { "${it.firstName} ${it.surname}" } ?: "—",
                amount = p.amount ?: BigDecimal.ZERO,
                currency = p.currency ?: "",
                method = p.paymentMethod?.name?.replace("_", " ") ?: "",
                reference = p.paymentReference,
                status = p.status.name.replace("_", " "),
                recordedBy = p.recordedBy?.let { userMap[it] },
                recordedAt = p.createdAt?.toString() ?: ""
            )
        }.sortedByDescending { it.paymentDate }

        val methodBreakdown = rows.groupBy { it.method }.map { (method, group) ->
            PaymentMethodBreakdown(method, group.size, group.sumOf { it.amount })
        }

        return PaymentHistoryReportResponse(
            totalAmount = rows.sumOf { it.amount },
            paymentCount = rows.size,
            methodBreakdown = methodBreakdown,
            payments = rows
        )
    }

    // ── Task Performance Report ──

    @Transactional(readOnly = true)
    fun getTaskPerformanceReport(tenantId: UUID, dateFrom: LocalDate, dateTo: LocalDate): TaskPerformanceReportResponse {
        val startInstant = dateFrom.atStartOfDay().toInstant(ZoneOffset.UTC)
        val endInstant = dateTo.plusDays(1).atStartOfDay().toInstant(ZoneOffset.UTC)
        val tasks = taskRepository.findByTenantIdAndCreatedAtBetween(tenantId, startInstant, endInstant)
        val today = LocalDate.now()

        // Batch-fetch assignees
        val assigneeIds = tasks.mapNotNull { it.assignedTo }.distinct()
        val assigneeMap = if (assigneeIds.isNotEmpty()) {
            userRepository.findAllById(assigneeIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()

        val rows = tasks.map { t ->
            val assigneeName = t.assignedTo?.let { assigneeMap[it] }
            val daysToComplete = if (t.completedAt != null && t.createdAt != null) {
                ChronoUnit.DAYS.between(t.createdAt, t.completedAt).toInt()
            } else null
            val isOverdue = (t.dueDate?.let { it < today } ?: false) &&
                t.status != TaskStatus.COMPLETED && t.status != TaskStatus.CANCELLED

            TaskPerformanceRow(
                title = t.title ?: "",
                category = t.category?.name,
                assignedTo = assigneeName,
                status = t.status.name,
                priority = t.priority.name,
                dueDate = t.dueDate?.toString(),
                completedAt = t.completedAt?.toString(),
                daysToComplete = daysToComplete,
                isOverdue = isOverdue
            )
        }

        val completedTasks = rows.filter { it.status == "COMPLETED" }
        val completionRate = if (rows.isNotEmpty()) (completedTasks.size.toDouble() / rows.size * 100) else 0.0
        val avgResolutionDays = if (completedTasks.isNotEmpty()) {
            completedTasks.mapNotNull { it.daysToComplete }.average()
        } else null

        val statusBreakdown = rows.groupBy { it.status }.map { (s, group) ->
            TaskStatusBreakdown(s, group.size)
        }
        val categoryBreakdown = rows.groupBy { it.category ?: "UNCATEGORIZED" }.map { (cat, group) ->
            TaskCategoryBreakdown(cat, group.size, group.count { it.status == "COMPLETED" })
        }

        return TaskPerformanceReportResponse(
            totalTasks = rows.size,
            completedCount = completedTasks.size,
            overdueCount = rows.count { it.isOverdue },
            completionRate = completionRate.toBigDecimal().setScale(1, RoundingMode.HALF_UP).toDouble(),
            avgResolutionDays = avgResolutionDays?.toBigDecimal()?.setScale(1, RoundingMode.HALF_UP)?.toDouble(),
            statusBreakdown = statusBreakdown,
            categoryBreakdown = categoryBreakdown,
            tasks = rows
        )
    }

    // ── Disbursement Report ──

    @Transactional(readOnly = true)
    fun getDisbursementReport(
        tenantId: UUID,
        dateFrom: LocalDate,
        dateTo: LocalDate,
        portfolioId: UUID? = null,
    ): DisbursementReportResponse {
        val loans = loanRepository.findDisbursedBetween(tenantId, DISBURSED_STATUSES, dateFrom, dateTo)
            .let { if (portfolioId != null) it.filter { l -> l.portfolio?.id == portfolioId } else it }

        val rows = loans.map { loan ->
            DisbursementRow(
                loanCode = loan.loanCode ?: "",
                lenderName = loan.lender?.let { "${it.firstName} ${it.surname}" } ?: "—",
                currency = loan.currency ?: "",
                principal = loan.principalAmount ?: BigDecimal.ZERO,
                interestRate = loan.interestRate ?: BigDecimal.ZERO,
                interestModel = loan.interestModel?.name ?: "",
                disbursementDate = loan.disbursementDate?.toString() ?: "",
                maturityDate = loan.maturityDate?.toString(),
                repaymentPeriods = loan.repaymentPeriods ?: 0,
                status = loan.status.name
            )
        }.sortedBy { it.disbursementDate }

        return DisbursementReportResponse(
            totalDisbursed = rows.sumOf { it.principal },
            disbursementCount = rows.size,
            disbursements = rows
        )
    }

    // ── Audit Trail Report ──

    @Transactional(readOnly = true)
    fun getAuditTrailReport(tenantId: UUID, entityType: String?, action: AuditAction?): AuditTrailReportResponse {
        val page = when {
            entityType != null -> auditLogRepository.findByTenantIdAndEntityType(tenantId, entityType, Pageable.ofSize(500))
            action != null -> auditLogRepository.findByTenantIdAndAction(tenantId, action, Pageable.ofSize(500))
            else -> auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, Pageable.ofSize(500))
        }

        val userCache = mutableMapOf<UUID, String?>()

        val entries = page.content.map { log ->
            val email = log.userId?.let { uid ->
                userCache.getOrPut(uid) {
                    userRepository.findById(uid).orElse(null)?.email
                }
            }
            AuditTrailRow(
                timestamp = log.createdAt?.toString() ?: "",
                userEmail = email,
                action = log.action?.name ?: "",
                entityType = log.entityType ?: "",
                entityId = log.entityId?.toString(),
                description = log.description
            )
        }

        return AuditTrailReportResponse(
            totalEntries = page.totalElements.toInt(),
            entries = entries
        )
    }
}
