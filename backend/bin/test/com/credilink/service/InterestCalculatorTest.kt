package com.credilink.service

import com.credilink.enums.InterestModel
import com.credilink.util.InterestCalculator
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.math.RoundingMode

class InterestCalculatorTest {

    @Test
    fun `COMPOUNDED_BULLET - principal 100000 rate 12 percent duration 12 months`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.COMPOUNDED_BULLET,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.12"),
            tenorMonths = BigDecimal("12"),
            repaymentPeriods = 12
        )

        // (1 + 0.01)^12 = 1.126825... => maturityAmount = 112682.50
        val expectedMaturity = BigDecimal("112682.50")
        val expectedInterest = expectedMaturity.subtract(BigDecimal("100000"))

        assertEquals(expectedMaturity, result.maturityAmount)
        assertEquals(expectedInterest, result.totalInterest)
        assertNotNull(result.effectiveRate)
        assertNotNull(result.monthlyRepayment)

        // monthlyRepayment = 112682.50 / 12 = 9390.21
        val expectedMonthly = expectedMaturity.divide(BigDecimal("12"), 2, RoundingMode.HALF_UP)
        assertEquals(expectedMonthly, result.monthlyRepayment)
    }

    @Test
    fun `NON_COMPOUND_MONTHLY - principal 100000 rate 12 percent duration 12 months`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.NON_COMPOUND_MONTHLY,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.12"),
            tenorMonths = BigDecimal("12"),
            repaymentPeriods = 12
        )

        // monthlyInterest = 100000 * 0.01 = 1000
        // totalInterest = 1000 * 12 = 12000
        // maturityAmount = 112000
        // monthlyPayment = 112000 / 12 = 9333.33
        assertEquals(BigDecimal("12000.00"), result.totalInterest)
        assertEquals(BigDecimal("112000.00"), result.maturityAmount)

        val expectedMonthly = BigDecimal("112000").divide(BigDecimal("12"), 2, RoundingMode.HALF_UP)
        assertEquals(expectedMonthly, result.monthlyRepayment)
        assertNull(result.effectiveRate)
    }

    @Test
    fun `NON_COMPOUND_BULLET - principal 100000 rate 12 percent duration 12 months`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.NON_COMPOUND_BULLET,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.12"),
            tenorMonths = BigDecimal("12"),
            repaymentPeriods = 0
        )

        // yearFraction = 12/12 = 1
        // totalInterest = 100000 * 0.12 * 1 = 12000
        assertEquals(BigDecimal("12000.00"), result.totalInterest)
        assertEquals(BigDecimal("112000.00"), result.maturityAmount)
        assertNull(result.monthlyRepayment)
        assertNull(result.effectiveRate)
    }

    @Test
    fun `zero percent interest rate returns zero interest`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.NON_COMPOUND_BULLET,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.00"),
            tenorMonths = BigDecimal("12"),
            repaymentPeriods = 0
        )

        assertEquals(BigDecimal("0.00"), result.totalInterest)
        assertEquals(BigDecimal("100000.00"), result.maturityAmount)
    }

    @Test
    fun `zero percent interest rate compounded returns zero interest`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.COMPOUNDED_BULLET,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.00"),
            tenorMonths = BigDecimal("12"),
            repaymentPeriods = 1
        )

        assertEquals(BigDecimal("100000.00"), result.maturityAmount)
        assertEquals(BigDecimal("0.00"), result.totalInterest)
    }

    @Test
    fun `one month duration non-compound monthly`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.NON_COMPOUND_MONTHLY,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.12"),
            tenorMonths = BigDecimal("1"),
            repaymentPeriods = 1
        )

        // monthlyInterest = 100000 * 0.01 = 1000
        // totalInterest = 1000 * 1 = 1000
        // maturityAmount = 101000
        assertEquals(BigDecimal("1000.00"), result.totalInterest)
        assertEquals(BigDecimal("101000.00"), result.maturityAmount)
        assertEquals(BigDecimal("101000.00"), result.monthlyRepayment)
    }

    @Test
    fun `one month duration compounded bullet`() {
        val result = InterestCalculator.calculate(
            model = InterestModel.COMPOUNDED_BULLET,
            principal = BigDecimal("100000"),
            annualRate = BigDecimal("0.12"),
            tenorMonths = BigDecimal("1"),
            repaymentPeriods = 1
        )

        // (1 + 0.01)^1 = 1.01 => maturityAmount = 101000
        assertEquals(BigDecimal("101000.00"), result.maturityAmount)
        assertEquals(BigDecimal("1000.00"), result.totalInterest)
    }
}
