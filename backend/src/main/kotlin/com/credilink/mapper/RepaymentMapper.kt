package com.credilink.mapper

import com.credilink.dto.response.RepaymentResponse
import com.credilink.entity.RepaymentSchedule

fun RepaymentSchedule.toResponse() = RepaymentResponse(
    id = id.toString(),
    loanId = loan?.id.toString(),
    periodNumber = periodNumber!!,
    dueDate = dueDate.toString(),
    expectedAmount = expectedAmount!!.toPlainString(),
    actualAmountPaid = null,
    paymentDate = null,
    variance = null,
    outstandingBalance = "0",
    principalDue = principalDue?.toPlainString(),
    interestDue = interestDue?.toPlainString(),
    status = status!!.name
)
