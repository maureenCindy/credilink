package com.credilink.mapper

import com.credilink.dto.response.LoanResponse
import com.credilink.dto.response.ProjectedCost
import com.credilink.dto.response.ProjectedScheduleEntry
import com.credilink.entity.Loan
import com.credilink.enums.*
import com.credilink.permission.ResponseShaper
import com.credilink.util.LoanCalculationEngine
import java.math.BigDecimal
import java.math.RoundingMode

fun Loan.toResponse(
    officerName: String? = null,
    masker: ResponseShaper = ResponseShaper.OWNER_BYPASS
): LoanResponse {
    val e = "loans"
    val inv = "lenders"
    val m = ResponseShaper.MASKED
    return LoanResponse(
        id = id.toString(),
        loanCode = loanCode!!,
        lenderId = lender?.id.toString(),
        lenderCode = lender?.lenderCode,
        lenderName = if (masker.canSee(inv, "basic"))
            "${lender?.firstName ?: ""} ${lender?.surname ?: ""}".trim()
        else m,
        lenderInitials = if (masker.canSee(inv, "reference"))
            listOfNotNull(
                lender?.firstName?.firstOrNull()?.uppercase(),
                lender?.surname?.firstOrNull()?.uppercase()
            ).joinToString("")
        else null,
        interestModel = interestModel?.name,
        currency = currency!!,
        proceeds = masker.mask(e, "full", proceeds!!.toPlainString(), m)!!,
        principalAmount = masker.mask(e, "standard", principalAmount!!.toPlainString(), m)!!,
        interestRate = masker.mask(e, "standard", interestRate!!.toPlainString(), m)!!,
        effectiveRate = masker.mask(e, "full", effectiveRate?.toPlainString(), m),
        disbursementDate = masker.mask(e, "basic", disbursementDate.toString(), m)!!,
        maturityDate = masker.mask(e, "basic", maturityDate.toString(), m)!!,
        repaymentPeriods = if (masker.canSee(e, "basic")) repaymentPeriods!! else 0,
        tenorMonths = masker.hide(e, "basic", tenorMonths?.toPlainString()),
        tenorDays = masker.hideInt(e, "basic", tenorDays),
        totalInterest = masker.mask(e, "full", totalInterest?.toPlainString(), m),
        maturityAmount = masker.mask(e, "full", maturityAmount?.toPlainString(), m),
        monthlyRepayment = masker.mask(e, "standard", monthlyRepayment?.toPlainString(), m),
        status = status.name,
        riskState = riskState.name,
        closureReason = closureReason?.name,
        refinancedByLoanId = refinancedByLoanId?.toString(),
        documentState = documentState,
        assetClass = null,
        notes = masker.hide(e, "full", notes),
        assignedOfficerId = assignedTo?.toString(),
        assignedOfficerName = officerName,
        loanProductId = loanProduct?.id?.toString(),
        loanProductName = loanProduct?.name,
        paymentFrequency = paymentFrequency,
        rateFrequency = rateFrequency,
        interestModelSnapshot = interestModelSnapshot,
        repaymentModelSnapshot = repaymentModelSnapshot,
        createdBy = createdBy?.toString(),
        submittedForApprovalAt = submittedForApprovalAt?.toString(),
        projectedCost = computeProjectedCost(this),
        verdict = computeVerdict(this),
        benchmarkRate = portfolio?.benchmarkRate?.toPlainString(),
        createdAt = createdAt.toString()
    )
}

/**
 * Cheap/fair/expensive verdict relative to the portfolio's benchmark rate.
 * Compares the loan's effective annual rate (or the projected one for DRAFT) against
 * the benchmark: ≤80% → green, ≤120% → amber, >120% → red.
 * Returns null when either side is missing.
 */
private fun computeVerdict(loan: Loan): String? {
    val benchmark = loan.portfolio?.benchmarkRate ?: return null  // benchmark stored as percent (e.g. 10.00)
    val effectiveRateFraction = loan.effectiveRate?.let {
        // Persisted effective rate is stored as a percent (e.g. 72.000000), convert to fraction
        it.divide(BigDecimal("100"), 10, RoundingMode.HALF_UP)
    } ?: computeProjectedCost(loan)?.effectiveRate?.let { BigDecimal(it) }
    if (effectiveRateFraction == null) return null
    val ratePct = effectiveRateFraction.multiply(BigDecimal("100"))
    val low = benchmark.multiply(BigDecimal("0.8"))
    val high = benchmark.multiply(BigDecimal("1.2"))
    return when {
        ratePct <= low -> "green"
        ratePct <= high -> "amber"
        else -> "red"
    }
}

/**
 * Compute projected cost for DRAFT loans by running the same engine that runs at activation.
 * Returns null when status is not DRAFT or required terms are missing.
 */
private fun computeProjectedCost(loan: Loan): ProjectedCost? {
    if (loan.status != LoanStatus.DRAFT) return null
    val snapshot = loan.repaymentModelSnapshot ?: return null
    val interestSnap = loan.interestModelSnapshot ?: return null
    val principal = loan.principalAmount ?: return null
    val rate = loan.interestRate ?: return null
    val disb = loan.disbursementDate ?: return null
    val maturity = loan.maturityDate ?: return null
    val periods = loan.repaymentPeriods ?: return null

    val interestMethod = (interestSnap["interestMethod"] as? String)
        ?.takeIf { it.isNotBlank() }
        ?.let { runCatching { InterestMethod.valueOf(it) }.getOrNull() }
        ?: return null
    val compounding = (interestSnap["compoundingFrequency"] as? String)
        ?.takeIf { it.isNotBlank() }
        ?.let { runCatching { CompoundingFrequency.valueOf(it) }.getOrNull() }
    val paymentFrequency = (snapshot["paymentFrequency"] as? String)
        ?.takeIf { it.isNotBlank() }
        ?.let { runCatching { PaymentFrequency.valueOf(it) }.getOrNull() }
        ?: return null
    val principalPaymentType = (snapshot["principalPaymentType"] as? String)
        ?.takeIf { it.isNotBlank() }
        ?.let { runCatching { PrincipalPaymentType.valueOf(it) }.getOrNull() }
        ?: return null
    val interestPaymentTiming = (snapshot["interestPaymentTiming"] as? String)
        ?.takeIf { it.isNotBlank() }
        ?.let { runCatching { InterestPaymentTiming.valueOf(it) }.getOrNull() }
        ?: InterestPaymentTiming.PERIODIC
    val gracePeriodType = (snapshot["gracePeriodType"] as? String)
        ?.takeIf { it.isNotBlank() }
        ?.let { runCatching { GracePeriodType.valueOf(it) }.getOrNull() }
        ?: GracePeriodType.NONE
    val gracePeriodDuration = (snapshot["gracePeriodDuration"] as? Number)?.toInt() ?: 0

    // Convert percent to decimal (e.g. 4.00 → 0.04). PM rates are annualised (×12).
    val isPerMonth = loan.rateFrequency.equals("PM", ignoreCase = true)
    val annualRateDecimal = rate
        .divide(BigDecimal("100"), 10, RoundingMode.HALF_UP)
        .let { if (isPerMonth) it.multiply(BigDecimal("12")) else it }

    val totalPeriods = periods.coerceAtLeast(1)

    return runCatching {
        val output = LoanCalculationEngine.calculate(
            LoanCalculationEngine.Input(
                principal = principal,
                annualRate = annualRateDecimal,
                disbursementDate = disb,
                maturityDate = maturity,
                totalPeriods = totalPeriods,
                interestMethod = interestMethod,
                compoundingFrequency = compounding,
                paymentFrequency = paymentFrequency,
                principalPaymentType = principalPaymentType,
                interestPaymentTiming = interestPaymentTiming,
                gracePeriodType = gracePeriodType,
                gracePeriodDuration = gracePeriodDuration,
            )
        )
        ProjectedCost(
            totalInterest = output.totalInterest.toPlainString(),
            maturityAmount = output.maturityAmount.toPlainString(),
            periodicRepayment = output.periodicRepayment?.toPlainString(),
            effectiveRate = output.effectiveRate?.toPlainString(),
            schedule = output.scheduleEntries.map {
                ProjectedScheduleEntry(
                    periodNumber = it.periodNumber,
                    dueDate = it.dueDate.toString(),
                    principalDue = it.principalDue.toPlainString(),
                    interestDue = it.interestDue.toPlainString(),
                    totalDue = it.totalDue.toPlainString(),
                    outstandingBalance = it.outstandingBalance.toPlainString(),
                    isGracePeriod = it.isGracePeriod,
                )
            },
        )
    }.getOrNull()
}

