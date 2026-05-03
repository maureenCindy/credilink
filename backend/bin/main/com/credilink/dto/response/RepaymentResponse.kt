package com.credilink.dto.response

data class RepaymentResponse(
    val id: String,
    val loanId: String,
    val periodNumber: Int,
    val dueDate: String,
    val expectedAmount: String,
    val actualAmountPaid: String?,
    val paymentDate: String?,
    val variance: String?,
    val outstandingBalance: String,
    val principalDue: String? = null,
    val interestDue: String? = null,
    val status: String
)
