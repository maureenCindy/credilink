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
 * Populates a sample portfolio with realistic demo data so new users
 * can explore features immediately without manual setup.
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

        // Sample lenders
        val lender1 = createLender(portfolio, tenantId, "Smith", "John", "john.smith@example.com", "+1234567890")
        val lender2 = createLender(portfolio, tenantId, "Chen", "Sarah", "sarah.chen@example.com", "+0987654321")
        val lender3 = createLender(portfolio, tenantId, "Moyo", "Tendai", "tendai.moyo@example.com", "+263771234567")

        // Active loan — 12 months, 3 payments made, 1 overdue
        val loan1 = createLoan(portfolio, tenantId, lender1,
            principal = BigDecimal("50000"), rate = BigDecimal("12.5"),
            disbursement = today.minusMonths(4), maturity = today.plusMonths(8),
            periods = 12, status = LoanStatus.ACTIVE, currency = "USD")
        createRepayments(loan1, paidCount = 3, overdueCount = 1, totalPeriods = 12)

        // Matured loan — fully repaid
        val loan2 = createLoan(portfolio, tenantId, lender2,
            principal = BigDecimal("25000"), rate = BigDecimal("10.0"),
            disbursement = today.minusMonths(13), maturity = today.minusMonths(1),
            periods = 12, status = LoanStatus.MATURED, currency = "USD")
        createRepayments(loan2, paidCount = 12, overdueCount = 0, totalPeriods = 12)

        // Draft loan — not yet active
        createLoan(portfolio, tenantId, lender3,
            principal = BigDecimal("75000"), rate = BigDecimal("15.0"),
            disbursement = today.plusDays(7), maturity = today.plusMonths(12).plusDays(7),
            periods = 12, status = LoanStatus.DRAFT, currency = "USD")

        log.info("Populated sample portfolio {} with 3 lenders and 3 loans", portfolio.id)
    }

    private fun createLender(portfolio: Portfolio, tenantId: UUID, surname: String, firstName: String, email: String, phone: String): Lender {
        val code = LenderCodeGenerator.generate(firstName, surname)
        val lender = Lender().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            this.lenderCode = code
            this.surname = surname
            this.firstName = firstName
            this.email = email
            this.phone = phone
            this.status = LenderStatus.ACTIVE
            this.isSample = true
        }
        return lenderRepository.save(lender)
    }

    private fun createLoan(
        portfolio: Portfolio, tenantId: UUID, lender: Lender,
        principal: BigDecimal, rate: BigDecimal,
        disbursement: LocalDate, maturity: LocalDate,
        periods: Int, status: LoanStatus, currency: String
    ): Loan {
        val code = LoanCodeGenerator.generate(lender.firstName ?: "", lender.surname ?: "")
        val monthlyRepayment = principal.multiply(BigDecimal.ONE.add(rate.divide(BigDecimal(100))))
            .divide(BigDecimal(periods), 2, RoundingMode.HALF_UP)
        val totalInterest = monthlyRepayment.multiply(BigDecimal(periods)).subtract(principal)

        val loan = Loan().apply {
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
            this.maturityAmount = principal.add(totalInterest)
            this.monthlyRepayment = monthlyRepayment
            this.status = status
            this.isSample = true
        }
        return loanRepository.save(loan)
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

            val schedule = RepaymentSchedule().apply {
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
            }
            repaymentScheduleRepository.save(schedule)
        }
    }
}
