package com.credilink.mapper

import com.credilink.dto.response.RepaymentResponse
import com.credilink.entity.RepaymentSchedule

fun RepaymentSchedule.toResponse() = RepaymentResponse(
    id = id.toString(),
    loanId = loan?.id.toString(),
    periodNumber = periodNumber!!,
    dueDate = dueDate.toString(),
    expectedAmount = expectedAmount!!.toPlainString(),
    actualAmountPaid = actualAmountPaid?.toPlainString(),
    paymentDate = paymentDate?.toString(),
    variance = variance?.toPlainString(),
    outstandingBalance = outstandingBalance!!.toPlainString(),
    status = status!!.name
)
