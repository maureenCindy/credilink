package com.credilink.service

import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.RepaymentResponse
import com.credilink.entity.Loan
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.InterestModel
import com.credilink.enums.RepaymentStatus
import com.credilink.mapper.toResponse
import com.credilink.repository.RepaymentScheduleRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.UUID

@Service
class RepaymentService(
    private val repaymentScheduleRepository: RepaymentScheduleRepository
) {
    @Transactional(readOnly = true)
    fun getSchedule(loanId: UUID, tenantId: UUID): List<RepaymentResponse> {
        return repaymentScheduleRepository.findByLoanIdAndTenantId(loanId, tenantId)
            .map { it.toResponse() }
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
                tenantId = loan.tenantId
                this.loan = loan
                periodNumber = 1
                dueDate = loan.maturityDate
                expectedAmount = maturityAmount
                outstandingBalance = maturityAmount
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
                tenantId = loan.tenantId
                this.loan = loan
                periodNumber = i
                this.dueDate = dueDate
                expectedAmount = amount
                outstandingBalance = if (remainingBalance < BigDecimal.ZERO) BigDecimal.ZERO else remainingBalance
                status = RepaymentStatus.PENDING
            }
            repaymentScheduleRepository.save(schedule)
        }
    }
}
