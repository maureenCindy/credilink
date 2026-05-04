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
    /** Principal portion of `amountDue`. Always populated by the product engine; the legacy
     *  path leaves this at zero (the legacy calculator only reports the combined amount). */
    val principalDue: BigDecimal = BigDecimal.ZERO,
    /** Interest portion of `amountDue`. Same semantics as `principalDue`. */
    val interestDue: BigDecimal = BigDecimal.ZERO,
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
