package com.credilink.mapper

import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment

fun Payment.toResponse(loanCode: String? = null, investorName: String? = null) = PaymentResponse(
    id = id.toString(),
    repaymentScheduleId = repaymentScheduleId.toString(),
    loanId = loanId.toString(),
    loanCode = loanCode,
    investorName = investorName,
    amount = amount.toString(),
    currency = currency!!,
    exchangeRate = exchangeRate?.toString(),
    paymentMethod = paymentMethod?.name,
    paymentReference = paymentReference,
    paymentDate = paymentDate.toString(),
    proofOfPaymentPath = proofOfPaymentPath,
    status = status.name,
    approvedBy = approvedBy?.toString(),
    approvedAt = approvedAt?.toString(),
    rejectionReason = rejectionReason,
    recordedBy = recordedBy.toString(),
    createdAt = createdAt.toString()
)
