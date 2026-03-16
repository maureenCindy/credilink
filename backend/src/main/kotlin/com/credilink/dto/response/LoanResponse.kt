package com.credilink.dto.response

data class LoanResponse(
    val id: String,
    val loanCode: String,
    val investorId: String,
    val investorName: String,
    val interestModel: String,
    val currency: String,
    val proceeds: String,
    val principalAmount: String,
    val interestRate: String,
    val effectiveRate: String?,
    val disbursementDate: String,
    val maturityDate: String,
    val repaymentPeriods: Int,
    val tenorMonths: String?,
    val tenorDays: Int?,
    val totalInterest: String?,
    val maturityAmount: String?,
    val monthlyRepayment: String?,
    val status: String,
    val documentState: String?,
    val assetClass: String?,
    val notes: String?,
    val assignedOfficerId: String?,
    val assignedOfficerName: String?,
    val createdAt: String
)
