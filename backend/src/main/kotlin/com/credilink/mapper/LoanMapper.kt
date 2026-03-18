package com.credilink.mapper

import com.credilink.dto.response.LoanResponse
import com.credilink.entity.Loan
import com.credilink.permission.ResponseShaper

fun Loan.toResponse(
    officerName: String? = null,
    masker: ResponseShaper = ResponseShaper.OWNER_BYPASS
): LoanResponse {
    val e = "loans"
    val inv = "investors"
    val m = ResponseShaper.MASKED
    return LoanResponse(
        id = id.toString(),
        loanCode = loanCode!!,
        investorId = investor?.id.toString(),
        investorName = if (masker.canSee(inv, "basic"))
            "${investor?.firstName ?: ""} ${investor?.surname ?: ""}".trim()
        else m,
        investorInitials = if (masker.canSee(inv, "reference"))
            listOfNotNull(
                investor?.firstName?.firstOrNull()?.uppercase(),
                investor?.surname?.firstOrNull()?.uppercase()
            ).joinToString("")
        else null,
        interestModel = interestModel!!.name,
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
        status = status!!.name,
        documentState = documentState,
        assetClass = assetClass,
        notes = masker.hide(e, "full", notes),
        assignedOfficerId = assignedOfficerId?.toString(),
        assignedOfficerName = officerName,
        createdAt = createdAt.toString()
    )
}
