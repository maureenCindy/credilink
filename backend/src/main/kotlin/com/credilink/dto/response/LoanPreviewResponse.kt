package com.credilink.dto.response

import java.math.BigDecimal

data class LoanPreviewResponse(
    val loanCost: LoanCostOutput,
    val repaymentSchedule: List<ScheduleEntryOutput>,
    val portfolioImpact: PortfolioImpactOutput
)

data class LoanCostOutput(
    val principal: BigDecimal,
    val totalInterest: BigDecimal,
    val interestAsPctOfPrincipal: BigDecimal,
    val maturityAmount: BigDecimal,
    val monthlyRepayment: BigDecimal,
    val effectiveAnnualRate: BigDecimal,
    val tenorMonths: BigDecimal,
    val tenorDays: Int
)

data class ScheduleEntryOutput(
    val periodNumber: Int,
    val dueDate: String,
    val amountDue: BigDecimal,
    val outstandingBalance: BigDecimal,
    val isFinalPeriod: Boolean
)

data class PortfolioImpactOutput(
    val existingPrincipal: BigDecimal,
    val newTotalPrincipal: BigDecimal,
    val existingBlendedRate: BigDecimal,
    val newBlendedRate: BigDecimal,
    val existingTotalInterest: BigDecimal,
    val newTotalInterest: BigDecimal,
    val loanCountBefore: Int,
    val loanCountAfter: Int
)
