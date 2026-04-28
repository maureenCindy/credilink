package com.credilink.dto.response

data class LenderLoanSummaryResponse(
    val id: String,
    val loanCode: String,
    val status: String,
    val currency: String,
    val principalAmount: String,
    val interestRate: String,
    val maturityDate: String,
    val monthlyRepayment: String?,
    val totalPeriods: Int,
    val periodsCompleted: Int,
    val periodsRemaining: Int,
    val totalRepaid: String,
    val outstandingBalance: String,
    /** Earliest non-PAID schedule entry by due date — drives the borrower's next obligation. Null when fully paid. */
    val nextPaymentAmount: String?,
    val nextPaymentDate: String?,
    val createdAt: String
)
