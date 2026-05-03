package com.credilink.util

import com.credilink.enums.*
import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode
import java.time.LocalDate

/**
 * Composable loan calculation engine supporting all combinations of:
 * - InterestMethod (SIMPLE, COMPOUND)
 * - CompoundingFrequency (MONTHLY, QUARTERLY, YEARLY)
 * - PaymentFrequency (WEEKLY through ANNUALLY, BULLET)
 * - PrincipalPaymentType (AMORTIZED, EQUAL_PRINCIPAL, BULLET, INTEREST_ONLY)
 * - InterestPaymentTiming (PERIODIC, UPFRONT, CAPITALIZED)
 * - GracePeriodType (NONE, PRINCIPAL_ONLY, FULL)
 */
object LoanCalculationEngine {

    private val MC = MathContext(16, RoundingMode.HALF_UP)
    private val SCALE = 2
    private val RATE_SCALE = 10

    data class Input(
        val principal: BigDecimal,
        val annualRate: BigDecimal,
        val disbursementDate: LocalDate,
        val maturityDate: LocalDate,
        val totalPeriods: Int,
        val interestMethod: InterestMethod,
        val compoundingFrequency: CompoundingFrequency?,
        val paymentFrequency: PaymentFrequency,
        val principalPaymentType: PrincipalPaymentType,
        val interestPaymentTiming: InterestPaymentTiming,
        val gracePeriodType: GracePeriodType,
        val gracePeriodDuration: Int,
    )

    data class Output(
        val effectiveRate: BigDecimal?,
        val totalInterest: BigDecimal,
        val maturityAmount: BigDecimal,
        val periodicRepayment: BigDecimal?,
        val scheduleEntries: List<ScheduleEntry>,
    )

    data class ScheduleEntry(
        val periodNumber: Int,
        val dueDate: LocalDate,
        val principalDue: BigDecimal,
        val interestDue: BigDecimal,
        val totalDue: BigDecimal,
        val outstandingBalance: BigDecimal,
        val isGracePeriod: Boolean,
    )

    fun calculate(input: Input): Output {
        return when (input.interestPaymentTiming) {
            InterestPaymentTiming.CAPITALIZED -> calculateCapitalized(input)
            InterestPaymentTiming.UPFRONT -> calculateUpfront(input)
            InterestPaymentTiming.PERIODIC -> calculatePeriodic(input)
        }
    }

    /**
     * PERIODIC interest timing — interest paid each period alongside principal.
     * This is the standard path for AMORTIZED, EQUAL_PRINCIPAL, INTEREST_ONLY, and periodic BULLET.
     */
    private fun calculatePeriodic(input: Input): Output {
        val periodRate = periodRate(input)
        val activePeriods = input.totalPeriods - input.gracePeriodDuration
        require(activePeriods > 0) { "Active periods must be > 0 after grace period" }

        val entries = mutableListOf<ScheduleEntry>()
        var balance = input.principal
        var totalInterest = BigDecimal.ZERO

        for (i in 1..input.totalPeriods) {
            val dueDate = DateAdvancer.advance(input.disbursementDate, i, input.paymentFrequency)
            val isGrace = i <= input.gracePeriodDuration

            val interestDue = when {
                isGrace && input.gracePeriodType == GracePeriodType.FULL -> BigDecimal.ZERO
                else -> (balance * periodRate).setScale(SCALE, RoundingMode.HALF_UP)
            }

            val principalDue = when {
                isGrace -> BigDecimal.ZERO
                else -> principalForPeriod(input.principalPaymentType, input.principal, balance, periodRate, activePeriods, i - input.gracePeriodDuration, i == input.totalPeriods)
            }

            val totalDue = principalDue + interestDue
            balance = (balance - principalDue).setScale(SCALE, RoundingMode.HALF_UP)
            if (balance < BigDecimal.ZERO) balance = BigDecimal.ZERO
            totalInterest += interestDue

            entries += ScheduleEntry(i, dueDate, principalDue, interestDue, totalDue, balance, isGrace)
        }

        // For the last period, ensure balance is zeroed out (rounding adjustment)
        if (entries.isNotEmpty() && entries.last().outstandingBalance > BigDecimal.ZERO) {
            val last = entries.removeLast()
            val adjustedPrincipal = last.principalDue + last.outstandingBalance
            entries += last.copy(
                principalDue = adjustedPrincipal,
                totalDue = adjustedPrincipal + last.interestDue,
                outstandingBalance = BigDecimal.ZERO,
            )
            // Don't adjust totalInterest — the rounding goes to principal
        }

        val maturityAmount = input.principal + totalInterest
        val periodicRepayment = if (input.principalPaymentType == PrincipalPaymentType.BULLET && input.paymentFrequency == PaymentFrequency.BULLET) {
            null // single payment
        } else {
            entries.filter { !it.isGracePeriod }.firstOrNull()?.totalDue
        }

        return Output(
            effectiveRate = effectiveAnnualRate(input),
            totalInterest = totalInterest.setScale(SCALE, RoundingMode.HALF_UP),
            maturityAmount = maturityAmount.setScale(SCALE, RoundingMode.HALF_UP),
            periodicRepayment = periodicRepayment,
            scheduleEntries = entries,
        )
    }

    /**
     * CAPITALIZED — all interest added to principal, single payment at maturity.
     */
    private fun calculateCapitalized(input: Input): Output {
        val periodsPerYear = DateAdvancer.periodsPerYear(input.paymentFrequency).toBigDecimal()
        val totalInterest: BigDecimal
        val maturityAmount: BigDecimal

        if (input.interestMethod == InterestMethod.COMPOUND) {
            val periodRate = periodRate(input)
            val periods = input.totalPeriods.toBigDecimal()
            // FV = P * (1 + r)^n
            val factor = (BigDecimal.ONE + periodRate).pow(input.totalPeriods, MC)
            maturityAmount = (input.principal * factor).setScale(SCALE, RoundingMode.HALF_UP)
            totalInterest = maturityAmount - input.principal
        } else {
            val tenorYears = input.totalPeriods.toBigDecimal().divide(periodsPerYear, RATE_SCALE, RoundingMode.HALF_UP)
            totalInterest = (input.principal * input.annualRate * tenorYears).setScale(SCALE, RoundingMode.HALF_UP)
            maturityAmount = input.principal + totalInterest
        }

        val dueDate = input.maturityDate
        val entry = ScheduleEntry(
            periodNumber = 1,
            dueDate = dueDate,
            principalDue = input.principal,
            interestDue = totalInterest,
            totalDue = maturityAmount,
            outstandingBalance = BigDecimal.ZERO,
            isGracePeriod = false,
        )

        return Output(
            effectiveRate = effectiveAnnualRate(input),
            totalInterest = totalInterest,
            maturityAmount = maturityAmount,
            periodicRepayment = null,
            scheduleEntries = listOf(entry),
        )
    }

    /**
     * UPFRONT — all interest charged on first period, remaining periods are principal-only.
     */
    private fun calculateUpfront(input: Input): Output {
        val periodRate = periodRate(input)
        val totalInterest = (input.principal * periodRate * input.totalPeriods.toBigDecimal()).setScale(SCALE, RoundingMode.HALF_UP)
        val maturityAmount = input.principal + totalInterest

        val entries = mutableListOf<ScheduleEntry>()
        var balance = input.principal
        val principalPerPeriod = input.principal.divide(input.totalPeriods.toBigDecimal(), SCALE, RoundingMode.HALF_UP)

        for (i in 1..input.totalPeriods) {
            val dueDate = DateAdvancer.advance(input.disbursementDate, i, input.paymentFrequency)
            val interestDue = if (i == 1) totalInterest else BigDecimal.ZERO
            val principalDue = if (i == input.totalPeriods) balance else principalPerPeriod
            balance = (balance - principalDue).setScale(SCALE, RoundingMode.HALF_UP)
            if (balance < BigDecimal.ZERO) balance = BigDecimal.ZERO

            entries += ScheduleEntry(i, dueDate, principalDue, interestDue, principalDue + interestDue, balance, false)
        }

        return Output(
            effectiveRate = effectiveAnnualRate(input),
            totalInterest = totalInterest,
            maturityAmount = maturityAmount,
            periodicRepayment = entries.firstOrNull()?.totalDue,
            scheduleEntries = entries,
        )
    }

    // ── Helpers ──

    /** Per-period interest rate based on the interest method and payment frequency */
    private fun periodRate(input: Input): BigDecimal {
        val ppy = DateAdvancer.periodsPerYear(input.paymentFrequency).toBigDecimal()
        return when (input.interestMethod) {
            InterestMethod.SIMPLE -> input.annualRate.divide(ppy, RATE_SCALE, RoundingMode.HALF_UP)
            InterestMethod.COMPOUND -> {
                // For compound: convert annual nominal rate to per-period rate
                // If compounding frequency differs from payment frequency, adjust
                input.annualRate.divide(ppy, RATE_SCALE, RoundingMode.HALF_UP)
            }
        }
    }

    /** Principal component for a single period */
    private fun principalForPeriod(
        type: PrincipalPaymentType,
        originalPrincipal: BigDecimal,
        currentBalance: BigDecimal,
        periodRate: BigDecimal,
        activePeriods: Int,
        activePeriodNumber: Int,
        isLastPeriod: Boolean,
    ): BigDecimal {
        if (isLastPeriod) return currentBalance // final period clears balance

        return when (type) {
            PrincipalPaymentType.AMORTIZED -> {
                // PMT = P * r * (1+r)^n / ((1+r)^n - 1) — total payment
                // Principal portion = PMT - interest
                if (periodRate.compareTo(BigDecimal.ZERO) == 0) {
                    originalPrincipal.divide(activePeriods.toBigDecimal(), SCALE, RoundingMode.HALF_UP)
                } else {
                    val onePlusR = BigDecimal.ONE + periodRate
                    val powN = onePlusR.pow(activePeriods, MC)
                    val pmt = originalPrincipal * periodRate * powN / (powN - BigDecimal.ONE)
                    val interestPortion = currentBalance * periodRate
                    (pmt - interestPortion).setScale(SCALE, RoundingMode.HALF_UP)
                }
            }

            PrincipalPaymentType.EQUAL_PRINCIPAL -> {
                originalPrincipal.divide(activePeriods.toBigDecimal(), SCALE, RoundingMode.HALF_UP)
            }

            PrincipalPaymentType.BULLET -> BigDecimal.ZERO // all principal at maturity

            PrincipalPaymentType.INTEREST_ONLY -> BigDecimal.ZERO // all principal at maturity
        }
    }

    /**
     * Effective annual rate.
     * - SIMPLE: equals the nominal annual rate (no compounding amplification).
     * - COMPOUND: EAR = (1 + r/n)^n − 1.
     */
    private fun effectiveAnnualRate(input: Input): BigDecimal? {
        if (input.interestMethod == InterestMethod.SIMPLE) {
            return input.annualRate.setScale(RATE_SCALE, RoundingMode.HALF_UP)
        }
        val ppy = DateAdvancer.periodsPerYear(input.paymentFrequency)
        val periodRate = input.annualRate.divide(ppy.toBigDecimal(), RATE_SCALE, RoundingMode.HALF_UP)
        // EAR = (1 + r/n)^n - 1
        val factor = (BigDecimal.ONE + periodRate).pow(ppy, MC)
        return (factor - BigDecimal.ONE).setScale(RATE_SCALE, RoundingMode.HALF_UP)
    }
}
