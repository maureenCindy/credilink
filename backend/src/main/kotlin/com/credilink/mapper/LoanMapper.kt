package com.credilink.mapper

import com.credilink.dto.response.LoanResponse
import com.credilink.entity.Loan

fun Loan.toResponse(officerName: String? = null) = LoanResponse(
    id = id.toString(),
    loanCode = loanCode!!,
    investorId = investor?.id.toString(),
    investorName = "${investor?.firstName ?: ""} ${investor?.surname ?: ""}".trim(),
    interestModel = interestModel!!.name,
    currency = currency!!,
    proceeds = proceeds!!.toPlainString(),
    principalAmount = principalAmount!!.toPlainString(),
    interestRate = interestRate!!.toPlainString(),
    effectiveRate = effectiveRate?.toPlainString(),
    disbursementDate = disbursementDate.toString(),
    maturityDate = maturityDate.toString(),
    repaymentPeriods = repaymentPeriods!!,
    tenorMonths = tenorMonths?.toPlainString(),
    tenorDays = tenorDays,
    totalInterest = totalInterest?.toPlainString(),
    maturityAmount = maturityAmount?.toPlainString(),
    monthlyRepayment = monthlyRepayment?.toPlainString(),
    status = status!!.name,
    documentState = documentState,
    assetClass = assetClass,
    notes = notes,
    assignedOfficerId = assignedOfficerId?.toString(),
    assignedOfficerName = officerName,
    createdAt = createdAt.toString()
)
