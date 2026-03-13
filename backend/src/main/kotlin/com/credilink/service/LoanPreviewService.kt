package com.credilink.service

import com.credilink.dto.request.LoanPreviewRequest
import com.credilink.dto.response.*
import com.credilink.enums.InterestModel
import com.credilink.enums.LoanStatus
import com.credilink.exception.BadRequestException
import com.credilink.repository.LoanRepository
import com.credilink.util.InterestCalculator
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID

@Service
class LoanPreviewService(
    private val loanRepository: LoanRepository
) {
    companion object {
        private val mc = MathContext(10, RoundingMode.HALF_UP)
        private val TWELVE = BigDecimal(12)
        private val DAYS_PER_MONTH = BigDecimal("30.4375")
        val METRIC_STATUSES = listOf(LoanStatus.ACTIVE, LoanStatus.MATURED, LoanStatus.DEFAULTED, LoanStatus.RESTRUCTURED)
    }

    @Transactional(readOnly = true)
    fun calculate(tenantId: UUID, request: LoanPreviewRequest): LoanPreviewResponse {
        // Validate dates
        val disbursementDate = LocalDate.parse(request.disbursementDate)
        val maturityDate = LocalDate.parse(request.maturityDate)

        if (!maturityDate.isAfter(disbursementDate)) {
            throw BadRequestException("Maturity date must be after disbursement date")
        }

        val tenorDays = ChronoUnit.DAYS.between(disbursementDate, maturityDate)
        val tenorMonths = BigDecimal(tenorDays).divide(DAYS_PER_MONTH, 10, RoundingMode.HALF_UP)

        if (tenorMonths < BigDecimal.ONE) {
            throw BadRequestException("Tenor must be at least 1 month")
        }

        // Validate repayment periods
        val maxPeriods = tenorMonths.multiply(BigDecimal(2)).toInt()
        if (request.repaymentPeriods > maxPeriods) {
            throw BadRequestException("Repayment periods must not exceed ${maxPeriods} (tenor in months x 2)")
        }

        // Validate rate
        if (request.annualNominalRate > BigDecimal(2)) {
            throw BadRequestException("Annual nominal rate must not exceed 200%")
        }

        // Calculate loan cost using the existing InterestCalculator
        val calcResult = InterestCalculator.calculate(
            model = request.interestModel,
            principal = request.principal,
            annualRate = request.annualNominalRate,
            tenorMonths = tenorMonths,
            repaymentPeriods = request.repaymentPeriods
        )

        // Derive effective rate for non-compound models
        val effectiveRate = calcResult.effectiveRate
            ?: if (request.interestModel == InterestModel.COMPOUNDED_BULLET) {
                val monthlyRate = request.annualNominalRate.divide(TWELVE, mc)
                (BigDecimal.ONE.add(monthlyRate)).pow(12, mc).subtract(BigDecimal.ONE)
            } else {
                request.annualNominalRate
            }

        val monthlyRepayment = calcResult.monthlyRepayment
            ?: calcResult.maturityAmount.divide(BigDecimal(request.repaymentPeriods), 2, RoundingMode.HALF_UP)

        val interestAsPct = if (request.principal > BigDecimal.ZERO) {
            calcResult.totalInterest.multiply(BigDecimal(100)).divide(request.principal, 2, RoundingMode.HALF_UP)
        } else BigDecimal.ZERO

        val loanCost = LoanCostOutput(
            principal = request.principal.setScale(2, RoundingMode.HALF_UP),
            totalInterest = calcResult.totalInterest.setScale(2, RoundingMode.HALF_UP),
            interestAsPctOfPrincipal = interestAsPct,
            maturityAmount = calcResult.maturityAmount.setScale(2, RoundingMode.HALF_UP),
            monthlyRepayment = monthlyRepayment.setScale(2, RoundingMode.HALF_UP),
            effectiveAnnualRate = effectiveRate.setScale(6, RoundingMode.HALF_UP),
            tenorMonths = tenorMonths.setScale(2, RoundingMode.HALF_UP),
            tenorDays = tenorDays.toInt()
        )

        // Build repayment schedule
        val schedule = buildSchedule(
            disbursementDate, tenorMonths, request.repaymentPeriods,
            calcResult.maturityAmount, monthlyRepayment
        )

        // Calculate portfolio impact
        val portfolioImpact = buildPortfolioImpact(tenantId, request.principal, effectiveRate, calcResult.totalInterest)

        return LoanPreviewResponse(
            loanCost = loanCost,
            repaymentSchedule = schedule,
            portfolioImpact = portfolioImpact
        )
    }

    private fun buildSchedule(
        disbursementDate: LocalDate,
        tenorMonths: BigDecimal,
        repaymentPeriods: Int,
        maturityAmount: BigDecimal,
        monthlyRepayment: BigDecimal
    ): List<ScheduleEntryOutput> {
        val schedule = mutableListOf<ScheduleEntryOutput>()
        var balance = maturityAmount

        for (i in 1..repaymentPeriods) {
            val fractionComplete = BigDecimal(i).divide(BigDecimal(repaymentPeriods), 10, RoundingMode.HALF_UP)
            val monthsOffset = tenorMonths.multiply(fractionComplete, mc).toLong()
            val dueDate = disbursementDate.plusMonths(monthsOffset)

            balance = balance.subtract(monthlyRepayment)
            val isFinal = i == repaymentPeriods

            schedule.add(
                ScheduleEntryOutput(
                    periodNumber = i,
                    dueDate = dueDate.toString(),
                    amountDue = monthlyRepayment.setScale(2, RoundingMode.HALF_UP),
                    outstandingBalance = balance.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP),
                    isFinalPeriod = isFinal
                )
            )
        }

        return schedule
    }

    private fun buildPortfolioImpact(
        tenantId: UUID,
        newPrincipal: BigDecimal,
        newEffectiveRate: BigDecimal,
        newTotalInterest: BigDecimal
    ): PortfolioImpactOutput {
        val activeLoans = loanRepository.findByTenantIdAndStatusInWithInvestor(tenantId, METRIC_STATUSES)

        val existingPrincipal = activeLoans.sumOf { it.principalAmount ?: BigDecimal.ZERO }
        val existingTotalInterest = activeLoans.sumOf { it.totalInterest ?: BigDecimal.ZERO }

        // Weighted sum for blended rate
        val existingWeightedSum = activeLoans.sumOf { loan ->
            val rate = loan.effectiveRate ?: loan.interestRate?.divide(BigDecimal(100), 10, RoundingMode.HALF_UP) ?: BigDecimal.ZERO
            (loan.principalAmount ?: BigDecimal.ZERO).multiply(rate, mc)
        }

        val existingBlendedRate = if (existingPrincipal > BigDecimal.ZERO) {
            existingWeightedSum.divide(existingPrincipal, 6, RoundingMode.HALF_UP)
        } else BigDecimal.ZERO

        val newTotalPrincipal = existingPrincipal.add(newPrincipal)
        val newWeightedSum = existingWeightedSum.add(newPrincipal.multiply(newEffectiveRate, mc))
        val newBlendedRate = if (newTotalPrincipal > BigDecimal.ZERO) {
            newWeightedSum.divide(newTotalPrincipal, 6, RoundingMode.HALF_UP)
        } else BigDecimal.ZERO

        return PortfolioImpactOutput(
            existingPrincipal = existingPrincipal.setScale(2, RoundingMode.HALF_UP),
            newTotalPrincipal = newTotalPrincipal.setScale(2, RoundingMode.HALF_UP),
            existingBlendedRate = existingBlendedRate,
            newBlendedRate = newBlendedRate,
            existingTotalInterest = existingTotalInterest.setScale(2, RoundingMode.HALF_UP),
            newTotalInterest = existingTotalInterest.add(newTotalInterest).setScale(2, RoundingMode.HALF_UP),
            loanCountBefore = activeLoans.size,
            loanCountAfter = activeLoans.size + 1
        )
    }
}
