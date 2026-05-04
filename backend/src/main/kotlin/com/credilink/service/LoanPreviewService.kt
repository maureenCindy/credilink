package com.credilink.service

import com.credilink.dto.request.LoanPreviewRequest
import com.credilink.dto.response.*
import com.credilink.enums.GracePeriodType
import com.credilink.enums.InterestMethod
import com.credilink.enums.InterestModel
import com.credilink.enums.InterestPaymentTiming
import com.credilink.enums.LoanStatus
import com.credilink.enums.PrincipalPaymentType
import com.credilink.exception.BadRequestException
import com.credilink.repository.LoanRepository
import com.credilink.util.InterestCalculator
import com.credilink.util.LoanCalculationEngine
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.UUID

/**
 * Calculates a what-if loan preview for the calculator and the loan wizard's review step.
 *
 * Two paths, one entry point:
 *  - **Product-engine path** (preferred) — caller passes interestMethod + paymentFrequency +
 *    principalPaymentType. We dispatch to `LoanCalculationEngine` which handles the full
 *    product matrix (SIMPLE/COMPOUND × WEEKLY..ANNUALLY × AMORTIZED/EQUAL_PRINCIPAL/...) and
 *    advances dates by the actual payment cadence.
 *  - **Legacy path** — caller passes only `interestModel`. We route to `InterestCalculator`
 *    which only handles the three legacy models with monthly periods.
 *
 * Splitting the math here (rather than at the controller) lets the same endpoint serve old
 * clients that haven't migrated and new clients that pass full product config.
 */
@Service
class LoanPreviewService(
    private val loanRepository: LoanRepository
) {
    companion object {
        private val mc = MathContext(10, RoundingMode.HALF_UP)
        private val TWELVE = BigDecimal(12)
        private val DAYS_PER_MONTH = BigDecimal("30.4375")
        val METRIC_STATUSES = listOf(LoanStatus.ACTIVE)
    }

    @Transactional(readOnly = true)
    fun calculate(tenantId: UUID, request: LoanPreviewRequest): LoanPreviewResponse {
        // Common validation: dates and rate range. Mode-specific validation happens inside
        // each branch since the legacy path needs `interestModel` and the product path needs
        // `interestMethod` etc.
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

        val maxPeriods = tenorMonths.multiply(BigDecimal(2)).toInt()
        if (request.repaymentPeriods > maxPeriods) {
            throw BadRequestException("Repayment periods must not exceed ${maxPeriods} (tenor in months x 2)")
        }

        if (request.annualNominalRate > BigDecimal(2)) {
            throw BadRequestException("Annual nominal rate must not exceed 200%")
        }

        val (loanCost, schedule) = if (request.isProductEngineMode()) {
            calculateProductEngine(request, disbursementDate, maturityDate, tenorMonths, tenorDays)
        } else {
            calculateLegacy(request, disbursementDate, tenorMonths, tenorDays)
        }

        val portfolioImpact = buildPortfolioImpact(
            tenantId,
            request.principal,
            loanCost.effectiveAnnualRate,
            loanCost.totalInterest
        )

        return LoanPreviewResponse(
            loanCost = loanCost,
            repaymentSchedule = schedule,
            portfolioImpact = portfolioImpact
        )
    }

    /**
     * Product-engine path. Dispatches to `LoanCalculationEngine.calculate` which advances
     * dates by the actual payment cadence (so weekly loans get weekly entries, not monthly)
     * and produces principalDue / interestDue per row.
     *
     * Defaults match the calculator's UI: PERIODIC interest timing (the standard repayment
     * pattern) and no grace period. Full grace-period and interest-timing controls can be
     * added to the request DTO when the wizard surfaces them.
     */
    private fun calculateProductEngine(
        request: LoanPreviewRequest,
        disbursementDate: LocalDate,
        maturityDate: LocalDate,
        tenorMonths: BigDecimal,
        tenorDays: Long,
    ): Pair<LoanCostOutput, List<ScheduleEntryOutput>> {
        val output = LoanCalculationEngine.calculate(
            LoanCalculationEngine.Input(
                principal = request.principal,
                annualRate = request.annualNominalRate,
                disbursementDate = disbursementDate,
                maturityDate = maturityDate,
                totalPeriods = request.repaymentPeriods,
                interestMethod = request.interestMethod!!,
                compoundingFrequency = request.compoundingFrequency,
                paymentFrequency = request.paymentFrequency!!,
                principalPaymentType = request.principalPaymentType!!,
                interestPaymentTiming = InterestPaymentTiming.PERIODIC,
                gracePeriodType = GracePeriodType.NONE,
                gracePeriodDuration = 0,
            )
        )

        // Effective rate: SIMPLE interest = nominal annual; COMPOUND = engine-computed.
        val effectiveRate = output.effectiveRate
            ?: if (request.interestMethod == InterestMethod.SIMPLE) request.annualNominalRate
            else {
                val monthlyRate = request.annualNominalRate.divide(TWELVE, mc)
                (BigDecimal.ONE.add(monthlyRate)).pow(12, mc).subtract(BigDecimal.ONE)
            }

        // Periodic repayment: engine returns null for BULLET (single payment at maturity),
        // in which case we report the maturity amount as the "periodic" value so the UI's
        // periodic-repayment card has something useful.
        val periodicRepayment = output.periodicRepayment
            ?: output.maturityAmount

        val interestAsPct = if (request.principal > BigDecimal.ZERO) {
            output.totalInterest.multiply(BigDecimal(100)).divide(request.principal, 2, RoundingMode.HALF_UP)
        } else BigDecimal.ZERO

        val loanCost = LoanCostOutput(
            principal = request.principal.setScale(2, RoundingMode.HALF_UP),
            totalInterest = output.totalInterest.setScale(2, RoundingMode.HALF_UP),
            interestAsPctOfPrincipal = interestAsPct,
            maturityAmount = output.maturityAmount.setScale(2, RoundingMode.HALF_UP),
            monthlyRepayment = periodicRepayment.setScale(2, RoundingMode.HALF_UP),
            effectiveAnnualRate = effectiveRate.setScale(6, RoundingMode.HALF_UP),
            tenorMonths = tenorMonths.setScale(2, RoundingMode.HALF_UP),
            tenorDays = tenorDays.toInt()
        )

        val schedule = output.scheduleEntries.map { e ->
            ScheduleEntryOutput(
                periodNumber = e.periodNumber,
                dueDate = e.dueDate.toString(),
                amountDue = e.totalDue.setScale(2, RoundingMode.HALF_UP),
                principalDue = e.principalDue.setScale(2, RoundingMode.HALF_UP),
                interestDue = e.interestDue.setScale(2, RoundingMode.HALF_UP),
                outstandingBalance = e.outstandingBalance.setScale(2, RoundingMode.HALF_UP),
                isFinalPeriod = e.periodNumber == output.scheduleEntries.size,
            )
        }

        return loanCost to schedule
    }

    /**
     * Legacy path. Handled by `InterestCalculator` which only knows the three legacy interest
     * models and assumes monthly periods. Schedule rows here have `principalDue=0` and
     * `interestDue=0` — the legacy calculator only reports the combined amount.
     */
    private fun calculateLegacy(
        request: LoanPreviewRequest,
        disbursementDate: LocalDate,
        tenorMonths: BigDecimal,
        tenorDays: Long,
    ): Pair<LoanCostOutput, List<ScheduleEntryOutput>> {
        val interestModel = request.interestModel
            ?: throw BadRequestException("interestModel is required when product-engine fields are not provided")

        val calcResult = InterestCalculator.calculate(
            model = interestModel,
            principal = request.principal,
            annualRate = request.annualNominalRate,
            tenorMonths = tenorMonths,
            repaymentPeriods = request.repaymentPeriods
        )

        val effectiveRate = calcResult.effectiveRate
            ?: if (interestModel == InterestModel.COMPOUNDED_BULLET) {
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

        val schedule = buildLegacySchedule(
            disbursementDate, tenorMonths, request.repaymentPeriods,
            calcResult.maturityAmount, monthlyRepayment
        )

        return loanCost to schedule
    }

    private fun buildLegacySchedule(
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
        val activeLoans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, METRIC_STATUSES)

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
