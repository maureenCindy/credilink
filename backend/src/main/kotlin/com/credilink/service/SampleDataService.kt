package com.credilink.service

import com.credilink.entity.Lender
import com.credilink.entity.Loan
import com.credilink.entity.Portfolio
import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.InterestModel
import com.credilink.enums.LenderStatus
import com.credilink.enums.LoanStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.util.LenderCodeGenerator
import com.credilink.util.LoanCodeGenerator
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.util.UUID

/**
 * Populates a sample portfolio with one complete example of each resource
 * so new users can explore features immediately.
 *
 * Creates: 1 lender, 1 active loan (6 months, 3 paid + 1 overdue + 2 pending).
 */
@Service
class SampleDataService(
    private val lenderRepository: LenderRepository,
    private val loanRepository: LoanRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun populate(portfolio: Portfolio) {
        val tenantId = portfolio.tenantId!!
        val today = LocalDate.now()

        // 1 sample lender
        val lender = createLender(
            portfolio, tenantId,
            surname = "Moyo",
            firstName = "Tendai",
            email = "tendai.moyo@example.com",
            phone = "+263 77 123 4567"
        )

        // 1 active loan — 6 month term, disbursed 4 months ago
        // 3 payments made on time, 1 overdue, 2 pending
        val loan = createLoan(
            portfolio, tenantId, lender,
            principal = BigDecimal("10000"),
            rate = BigDecimal("12.0"),
            disbursement = today.minusMonths(4),
            maturity = today.plusMonths(2),
            periods = 6,
            status = LoanStatus.ACTIVE,
            currency = "USD"
        )
        createRepayments(loan, paidCount = 3, overdueCount = 1, totalPeriods = 6)

        log.info("Sample portfolio {} seeded: 1 lender, 1 loan, 6 repayments", portfolio.id)
    }

    private fun createLender(
        portfolio: Portfolio, tenantId: UUID,
        surname: String, firstName: String, email: String, phone: String
    ): Lender {
        val code = LenderCodeGenerator.generate(firstName, surname)
        return lenderRepository.save(Lender().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            this.lenderCode = code
            this.surname = surname
            this.firstName = firstName
            this.email = email
            this.phone = phone
            this.status = LenderStatus.ACTIVE
            this.isSample = true
        })
    }

    private fun createLoan(
        portfolio: Portfolio, tenantId: UUID, lender: Lender,
        principal: BigDecimal, rate: BigDecimal,
        disbursement: LocalDate, maturity: LocalDate,
        periods: Int, status: LoanStatus, currency: String
    ): Loan {
        val code = LoanCodeGenerator.generate(lender.firstName ?: "", lender.surname ?: "")
        val totalWithInterest = principal.multiply(BigDecimal.ONE.add(rate.divide(BigDecimal(100))))
        val monthlyRepayment = totalWithInterest.divide(BigDecimal(periods), 2, RoundingMode.HALF_UP)
        val totalInterest = totalWithInterest.subtract(principal)

        return loanRepository.save(Loan().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            this.loanCode = code
            this.lender = lender
            this.interestModel = InterestModel.NON_COMPOUND_MONTHLY
            this.currency = currency
            this.proceeds = principal
            this.principalAmount = principal
            this.interestRate = rate
            this.effectiveRate = rate
            this.disbursementDate = disbursement
            this.maturityDate = maturity
            this.repaymentPeriods = periods
            this.totalInterest = totalInterest
            this.maturityAmount = totalWithInterest
            this.monthlyRepayment = monthlyRepayment
            this.status = status
            this.isSample = true
        })
    }

    private fun createRepayments(loan: Loan, paidCount: Int, overdueCount: Int, totalPeriods: Int) {
        val monthlyAmount = loan.monthlyRepayment ?: return
        val startDate = loan.disbursementDate ?: return

        for (period in 1..totalPeriods) {
            val dueDate = startDate.plusMonths(period.toLong())
            val status = when {
                period <= paidCount -> RepaymentStatus.PAID
                period <= paidCount + overdueCount -> RepaymentStatus.OVERDUE
                else -> RepaymentStatus.PENDING
            }

            repaymentScheduleRepository.save(RepaymentSchedule().apply {
                this.tenantId = loan.tenantId
                this.loan = loan
                this.periodNumber = period
                this.dueDate = dueDate
                this.expectedAmount = monthlyAmount
                this.actualAmountPaid = if (status == RepaymentStatus.PAID) monthlyAmount else BigDecimal.ZERO
                this.outstandingBalance = if (status == RepaymentStatus.PAID) BigDecimal.ZERO else monthlyAmount
                this.variance = if (status == RepaymentStatus.PAID) BigDecimal.ZERO else monthlyAmount.negate()
                this.status = status
                if (status == RepaymentStatus.PAID) {
                    this.paymentDate = dueDate
                }
            })
        }
    }
}
