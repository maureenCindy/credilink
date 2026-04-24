package com.credilink.util

import com.credilink.enums.InterestModel
import java.math.BigDecimal
import java.math.MathContext
import java.math.RoundingMode

@Deprecated("Use LoanCalculationEngine for new product-based loans")
data class InterestCalculationResult(
    val effectiveRate: BigDecimal?,
    val totalInterest: BigDecimal,
    val maturityAmount: BigDecimal,
    val monthlyRepayment: BigDecimal?
)

object InterestCalculator {
    private val mc = MathContext(10, RoundingMode.HALF_UP)
    private val TWELVE = BigDecimal(12)
    private val ONE = BigDecimal.ONE

    fun calculate(
        model: InterestModel,
        principal: BigDecimal,
        annualRate: BigDecimal,
        tenorMonths: BigDecimal,
        repaymentPeriods: Int
    ): InterestCalculationResult {
        return when (model) {
            InterestModel.COMPOUNDED_BULLET -> calculateCompoundedBullet(principal, annualRate, tenorMonths, repaymentPeriods)
            InterestModel.NON_COMPOUND_MONTHLY -> calculateNonCompoundMonthly(principal, annualRate, tenorMonths, repaymentPeriods)
            InterestModel.NON_COMPOUND_BULLET -> calculateNonCompoundBullet(principal, annualRate, tenorMonths)
        }
    }

    private fun calculateCompoundedBullet(
        principal: BigDecimal,
        annualRate: BigDecimal,
        tenorMonths: BigDecimal,
        repaymentPeriods: Int
    ): InterestCalculationResult {
        val monthlyRate = annualRate.divide(TWELVE, mc)
        val onePlusRate = ONE.add(monthlyRate)
        val power = tenorMonths.toInt()
        val compoundFactor = onePlusRate.pow(power, mc)

        val effectiveRate = compoundFactor.subtract(ONE)
        val maturityAmount = principal.multiply(compoundFactor, mc).setScale(2, RoundingMode.HALF_UP)
        val totalInterest = maturityAmount.subtract(principal)
        val monthlyRepayment = if (repaymentPeriods > 0) {
            maturityAmount.divide(BigDecimal(repaymentPeriods), 2, RoundingMode.HALF_UP)
        } else null

        return InterestCalculationResult(
            effectiveRate = effectiveRate.setScale(6, RoundingMode.HALF_UP),
            totalInterest = totalInterest,
            maturityAmount = maturityAmount,
            monthlyRepayment = monthlyRepayment
        )
    }

    private fun calculateNonCompoundMonthly(
        principal: BigDecimal,
        annualRate: BigDecimal,
        tenorMonths: BigDecimal,
        repaymentPeriods: Int
    ): InterestCalculationResult {
        val monthlyRate = annualRate.divide(TWELVE, mc)
        val monthlyInterest = principal.multiply(monthlyRate, mc)
        val totalInterest = monthlyInterest.multiply(tenorMonths, mc).setScale(2, RoundingMode.HALF_UP)
        val maturityAmount = principal.add(totalInterest)
        val monthlyRepayment = if (repaymentPeriods > 0) {
            maturityAmount.divide(BigDecimal(repaymentPeriods), 2, RoundingMode.HALF_UP)
        } else null

        return InterestCalculationResult(
            effectiveRate = null,
            totalInterest = totalInterest,
            maturityAmount = maturityAmount,
            monthlyRepayment = monthlyRepayment
        )
    }

    private fun calculateNonCompoundBullet(
        principal: BigDecimal,
        annualRate: BigDecimal,
        tenorMonths: BigDecimal
    ): InterestCalculationResult {
        val yearFraction = tenorMonths.divide(TWELVE, mc)
        val totalInterest = principal.multiply(annualRate, mc).multiply(yearFraction, mc).setScale(2, RoundingMode.HALF_UP)
        val maturityAmount = principal.add(totalInterest)

        return InterestCalculationResult(
            effectiveRate = null,
            totalInterest = totalInterest,
            maturityAmount = maturityAmount,
            monthlyRepayment = null // Single bullet payment
        )
    }
}
