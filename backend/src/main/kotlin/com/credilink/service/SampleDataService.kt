package com.credilink.service

import com.credilink.entity.Lender
import com.credilink.entity.Loan
import com.credilink.entity.Payment
import com.credilink.entity.Portfolio
import com.credilink.entity.RepaymentSchedule
import com.credilink.entity.Task
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.enums.InterestModel
import com.credilink.enums.LenderStatus
import com.credilink.enums.LoanStatus
import com.credilink.enums.PaymentMethod
import com.credilink.enums.PaymentStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.util.LenderCodeGenerator
import com.credilink.util.LoanCodeGenerator
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID

/**
 * Populates a sample portfolio with realistic demo data so new users
 * can explore all features immediately after signup.
 *
 * Creates:
 * - 1 lender (Tendai Moyo)
 * - 1 active loan ($10,000 at 12% p.a., 6 months, non-compound monthly)
 * - 6 repayment periods: 3 paid on time, 1 overdue, 2 pending
 *
 * All amounts use proper financial calculations:
 * - Monthly repayment = (principal + total interest) / periods
 * - Outstanding balance decreases with each payment
 * - Paid repayments have payment dates matching due dates
 */
@Service
class SampleDataService(
    private val lenderRepository: LenderRepository,
    private val loanRepository: LoanRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val taskRepository: TaskRepository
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

        // 1 active loan — $10,000 at 12% annual, 6 months, disbursed 4 months ago
        val disbursementDate = today.minusMonths(4)
        val maturityDate = today.plusMonths(2)
        val principal = BigDecimal("10000.00")
        val annualRate = BigDecimal("12.000000")
        val periods = 6

        // Simple interest: total interest = principal × (rate/100) × (months/12)
        val monthsFraction = BigDecimal(periods).divide(BigDecimal(12), 6, RoundingMode.HALF_UP)
        val totalInterest = principal.multiply(annualRate.divide(BigDecimal(100))).multiply(monthsFraction)
            .setScale(2, RoundingMode.HALF_UP)
        val maturityAmount = principal.add(totalInterest)
        val monthlyRepayment = maturityAmount.divide(BigDecimal(periods), 2, RoundingMode.HALF_UP)

        val tenorDays = ChronoUnit.DAYS.between(disbursementDate, maturityDate).toInt()
        val tenorMonths = BigDecimal(periods).setScale(2)

        val loan = createLoan(
            portfolio = portfolio,
            tenantId = tenantId,
            lender = lender,
            principal = principal,
            rate = annualRate,
            effectiveRate = annualRate,
            disbursement = disbursementDate,
            maturity = maturityDate,
            periods = periods,
            totalInterest = totalInterest,
            maturityAmount = maturityAmount,
            monthlyRepayment = monthlyRepayment,
            tenorMonths = tenorMonths,
            tenorDays = tenorDays,
            currency = "USD"
        )

        createRepayments(loan, paidCount = 3, overdueCount = 1, totalPeriods = 6, ownerId = portfolio.ownerId!!)
        createSampleTasks(tenantId, portfolio.ownerId!!, loan, today)

        log.info(
            "Sample portfolio {} seeded: 1 lender, 1 loan, 6 repayments, 4 tasks",
            portfolio.id
        )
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
        principal: BigDecimal, rate: BigDecimal, effectiveRate: BigDecimal,
        disbursement: LocalDate, maturity: LocalDate,
        periods: Int, totalInterest: BigDecimal, maturityAmount: BigDecimal,
        monthlyRepayment: BigDecimal, tenorMonths: BigDecimal, tenorDays: Int,
        currency: String
    ): Loan {
        val code = LoanCodeGenerator.generate(lender.firstName ?: "", lender.surname ?: "")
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
            this.effectiveRate = effectiveRate
            this.disbursementDate = disbursement
            this.maturityDate = maturity
            this.repaymentPeriods = periods
            this.tenorMonths = tenorMonths
            this.tenorDays = tenorDays
            this.totalInterest = totalInterest
            this.maturityAmount = maturityAmount
            this.monthlyRepayment = monthlyRepayment
            this.status = LoanStatus.ACTIVE
            this.isSample = true
        })
    }

    private fun createRepayments(loan: Loan, paidCount: Int, overdueCount: Int, totalPeriods: Int, ownerId: UUID) {
        val monthlyAmount = loan.monthlyRepayment ?: return
        val startDate = loan.disbursementDate ?: return
        val maturityAmount = loan.maturityAmount ?: return

        // Vary payment methods for realism
        val methods = listOf(PaymentMethod.BANK_TRANSFER, PaymentMethod.MOBILE_MONEY, PaymentMethod.BANK_TRANSFER)
        var runningBalance = maturityAmount

        for (period in 1..totalPeriods) {
            val dueDate = startDate.plusMonths(period.toLong())
            val status = when {
                period <= paidCount -> RepaymentStatus.PAID
                period <= paidCount + overdueCount -> RepaymentStatus.OVERDUE
                else -> RepaymentStatus.PENDING
            }

            val isPaid = status == RepaymentStatus.PAID
            val amountPaid = if (isPaid) monthlyAmount else BigDecimal.ZERO

            if (isPaid) {
                runningBalance = runningBalance.subtract(monthlyAmount)
            }

            val savedSchedule = repaymentScheduleRepository.save(RepaymentSchedule().apply {
                this.tenantId = loan.tenantId
                this.loan = loan
                this.periodNumber = period
                this.dueDate = dueDate
                this.expectedAmount = monthlyAmount
                this.actualAmountPaid = amountPaid
                this.outstandingBalance = if (isPaid) BigDecimal.ZERO else monthlyAmount
                this.variance = if (isPaid) BigDecimal.ZERO else monthlyAmount.negate()
                this.status = status
                if (isPaid) {
                    this.paymentDate = dueDate
                }
            })

            // Create payment record for paid periods
            if (isPaid) {
                val method = methods[(period - 1) % methods.size]
                paymentRepository.save(Payment().apply {
                    this.tenantId = loan.tenantId
                    this.repaymentScheduleId = savedSchedule.id
                    this.loanId = loan.id
                    this.amount = monthlyAmount
                    this.currency = loan.currency
                    this.paymentMethod = method
                    this.paymentReference = "SAM-${loan.loanCode}-P$period"
                    this.paymentDate = dueDate
                    this.status = PaymentStatus.APPROVED
                    this.approvedBy = ownerId
                    this.approvedAt = dueDate.atStartOfDay().toInstant(java.time.ZoneOffset.UTC)
                    this.recordedBy = ownerId
                })
            }
        }
    }

    private fun createSampleTasks(tenantId: UUID, ownerId: UUID, loan: Loan, today: LocalDate) {
        val tasks = listOf(
            // 1. Completed task — lender onboarding (done 3 months ago)
            Task().apply {
                this.tenantId = tenantId
                this.title = "Complete lender onboarding for Tendai Moyo"
                this.description = "Verify KYC documents, confirm contact details, and set up payment methods for the new lender."
                this.category = TaskCategory.DOCUMENT
                this.priority = TaskPriority.HIGH
                this.status = TaskStatus.COMPLETED
                this.assignedTo = ownerId
                this.assignedBy = ownerId
                this.loanId = loan.id
                this.dueDate = today.minusMonths(3).minusDays(5)
                this.completedAt = today.minusMonths(3).atStartOfDay().toInstant(java.time.ZoneOffset.UTC)
                this.completedBy = ownerId
                this.automationRuleName = "Complete lender onboarding"
            },
            // 2. Overdue task — follow up on overdue repayment
            Task().apply {
                this.tenantId = tenantId
                this.title = "Follow up on overdue repayment — Period 4"
                this.description = "Repayment for period 4 is overdue. Contact Tendai Moyo to arrange payment."
                this.category = TaskCategory.REPAYMENT
                this.priority = TaskPriority.URGENT
                this.status = TaskStatus.OPEN
                this.assignedTo = ownerId
                this.assignedBy = ownerId
                this.loanId = loan.id
                this.dueDate = today.minusDays(3)
                this.automationRuleName = "Follow up on upcoming repayment"
            },
            // 3. Open task — upcoming repayment follow-up
            Task().apply {
                this.tenantId = tenantId
                this.title = "Follow up on upcoming repayment — Period 5"
                this.description = "Repayment for period 5 is due in 2 weeks. Confirm payment arrangements with Tendai Moyo."
                this.category = TaskCategory.REPAYMENT
                this.priority = TaskPriority.MEDIUM
                this.status = TaskStatus.OPEN
                this.assignedTo = ownerId
                this.assignedBy = ownerId
                this.loanId = loan.id
                this.dueDate = today.plusDays(14)
                this.automationRuleName = "Follow up on upcoming repayment"
            },
            // 4. In-progress task — manual task
            Task().apply {
                this.tenantId = tenantId
                this.title = "Review loan terms before maturity"
                this.description = "Loan matures in 2 months. Review outstanding balance, confirm final payment, and prepare closure documentation."
                this.category = TaskCategory.CUSTOM
                this.priority = TaskPriority.HIGH
                this.status = TaskStatus.IN_PROGRESS
                this.assignedTo = ownerId
                this.assignedBy = ownerId
                this.loanId = loan.id
                this.dueDate = today.plusDays(30)
                this.automationRuleName = "Review loan for maturity"
            },
        )

        taskRepository.saveAll(tasks)
    }
}
