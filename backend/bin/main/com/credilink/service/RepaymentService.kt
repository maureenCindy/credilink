package com.credilink.service

import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.RepaymentResponse
import com.credilink.entity.Loan
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.InterestModel
import com.credilink.enums.PaymentStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.mapper.toResponse
import com.credilink.repository.PaymentAllocationRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.util.LoanCalculationEngine
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.util.UUID

@Service
class RepaymentService(
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val paymentAllocationRepository: PaymentAllocationRepository,
) {
    @Transactional(readOnly = true)
    fun getSchedule(loanId: UUID, tenantId: UUID): List<RepaymentResponse> {
        val entries = repaymentScheduleRepository.findByLoanIdAndTenantId(loanId, tenantId)

        // Aggregate paid amounts per entry: legacy 1:1 payments + new multi-allocations.
        val legacyByEntry: Map<UUID, Pair<BigDecimal, LocalDate?>> = paymentRepository.findByLoanId(loanId)
            .filter { (it.status == PaymentStatus.RECORDED || it.status == PaymentStatus.VERIFIED) && it.repaymentScheduleId != null }
            .groupBy { it.repaymentScheduleId!! }
            .mapValues { (_, list) ->
                val total = list.fold(BigDecimal.ZERO) { acc, p -> acc.add(p.amount ?: BigDecimal.ZERO) }
                val latest = list.mapNotNull { it.paymentDate }.maxOrNull()
                total to latest
            }

        return entries.map { entry ->
            val (legacyAmt, legacyDate) = legacyByEntry[entry.id] ?: (BigDecimal.ZERO to null)
            val allocations = paymentAllocationRepository.findByRepaymentScheduleId(entry.id!!)
            val allocAmount = allocations.fold(BigDecimal.ZERO) { acc, a -> acc.add(a.amount ?: BigDecimal.ZERO) }
            // Latest payment date among allocations — by joining via paymentId would require a query; cheap version:
            val allocDate = allocations.mapNotNull { paymentRepository.findById(it.paymentId!!).orElse(null)?.paymentDate }.maxOrNull()

            val totalPaid = legacyAmt.add(allocAmount)
            val expected = entry.expectedAmount ?: BigDecimal.ZERO
            val outstanding = expected.subtract(totalPaid).coerceAtLeast(BigDecimal.ZERO)
            val latestPaymentDate = listOfNotNull(legacyDate, allocDate).maxOrNull()

            entry.toResponse(
                actualAmountPaid = if (totalPaid > BigDecimal.ZERO) totalPaid.toPlainString() else null,
                paymentDate = latestPaymentDate?.toString(),
                outstandingBalance = outstanding.toPlainString(),
            )
        }
    }

    @Transactional
    fun generateSchedule(loan: Loan) {
        val periods = loan.repaymentPeriods ?: throw IllegalStateException("Loan repaymentPeriods is required to generate schedule")
        val disbursementDate = loan.disbursementDate ?: throw IllegalStateException("Loan disbursementDate is required to generate schedule")
        val maturityAmount = loan.maturityAmount ?: loan.principalAmount ?: throw IllegalStateException("Loan must have maturityAmount or principalAmount")
        val monthlyRepayment = loan.monthlyRepayment

        // For bullet loans, single payment at maturity
        if (loan.interestModel == InterestModel.NON_COMPOUND_BULLET) {
            val schedule = RepaymentSchedule().apply {
                this.loan = loan
                periodNumber = 1
                dueDate = loan.maturityDate
                expectedAmount = maturityAmount
                status = RepaymentStatus.PENDING
            }
            repaymentScheduleRepository.save(schedule)
            return
        }

        // For periodic repayments
        var remainingBalance = maturityAmount
        val paymentAmount = monthlyRepayment ?: maturityAmount.divide(BigDecimal(periods), 2, RoundingMode.HALF_UP)

        for (i in 1..periods) {
            val dueDate = disbursementDate.plusMonths(i.toLong())
            val isLast = i == periods
            val amount = if (isLast) remainingBalance else paymentAmount
            remainingBalance = remainingBalance.subtract(amount)

            val schedule = RepaymentSchedule().apply {
                this.loan = loan
                periodNumber = i
                this.dueDate = dueDate
                expectedAmount = amount
                status = RepaymentStatus.PENDING
            }
            repaymentScheduleRepository.save(schedule)
        }
    }

    /**
     * Generate schedule from the new LoanCalculationEngine output.
     * Used for product-based loans — includes principal/interest split per period.
     */
    @Transactional
    fun generateScheduleFromEngine(loan: Loan, entries: List<LoanCalculationEngine.ScheduleEntry>) {
        entries.forEach { entry ->
            val schedule = RepaymentSchedule().apply {
                this.loan = loan
                periodNumber = entry.periodNumber
                dueDate = entry.dueDate
                principalDue = entry.principalDue
                interestDue = entry.interestDue
                expectedAmount = entry.totalDue
                status = RepaymentStatus.PENDING
            }
            repaymentScheduleRepository.save(schedule)
        }
    }
}
