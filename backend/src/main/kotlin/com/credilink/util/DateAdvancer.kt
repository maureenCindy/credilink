package com.credilink.util

import com.credilink.enums.PaymentFrequency
import java.time.LocalDate

object DateAdvancer {

    fun advance(date: LocalDate, periods: Int, frequency: PaymentFrequency): LocalDate = when (frequency) {
        PaymentFrequency.WEEKLY -> date.plusWeeks(periods.toLong())
        PaymentFrequency.BI_WEEKLY -> date.plusWeeks(periods.toLong() * 2)
        PaymentFrequency.MONTHLY -> date.plusMonths(periods.toLong())
        PaymentFrequency.QUARTERLY -> date.plusMonths(periods.toLong() * 3)
        PaymentFrequency.SEMI_ANNUALLY -> date.plusMonths(periods.toLong() * 6)
        PaymentFrequency.ANNUALLY -> date.plusYears(periods.toLong())
        PaymentFrequency.BULLET -> date // maturity date used directly for bullet
    }

    fun periodsPerYear(frequency: PaymentFrequency): Int = when (frequency) {
        PaymentFrequency.WEEKLY -> 52
        PaymentFrequency.BI_WEEKLY -> 26
        PaymentFrequency.MONTHLY -> 12
        PaymentFrequency.QUARTERLY -> 4
        PaymentFrequency.SEMI_ANNUALLY -> 2
        PaymentFrequency.ANNUALLY -> 1
        PaymentFrequency.BULLET -> 1
    }

    /** Calculate number of repayment periods from tenor in months and payment frequency */
    fun periodsFromTenor(tenorMonths: Int, frequency: PaymentFrequency): Int = when (frequency) {
        PaymentFrequency.WEEKLY -> Math.round(tenorMonths * 4.33).toInt()
        PaymentFrequency.BI_WEEKLY -> Math.round(tenorMonths * 2.17).toInt()
        PaymentFrequency.MONTHLY -> tenorMonths
        PaymentFrequency.QUARTERLY -> Math.max(1, tenorMonths / 3)
        PaymentFrequency.SEMI_ANNUALLY -> Math.max(1, tenorMonths / 6)
        PaymentFrequency.ANNUALLY -> Math.max(1, tenorMonths / 12)
        PaymentFrequency.BULLET -> 1
    }
}
