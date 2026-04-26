package com.credilink.mapper

import com.credilink.dto.response.RepaymentResponse
import com.credilink.entity.RepaymentSchedule

fun RepaymentSchedule.toResponse(
    actualAmountPaid: String? = null,
    paymentDate: String? = null,
    outstandingBalance: String = "0",
) = RepaymentResponse(
    id = id.toString(),
    loanId = loan?.id.toString(),
    periodNumber = periodNumber!!,
    dueDate = dueDate.toString(),
    expectedAmount = expectedAmount!!.toPlainString(),
    actualAmountPaid = actualAmountPaid,
    paymentDate = paymentDate,
    variance = null,
    outstandingBalance = outstandingBalance,
    principalDue = principalDue?.toPlainString(),
    interestDue = interestDue?.toPlainString(),
    status = status!!.name
)
