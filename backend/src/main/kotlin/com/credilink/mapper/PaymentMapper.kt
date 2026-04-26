package com.credilink.mapper

import com.credilink.dto.response.PaymentAllocationItem
import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment

fun Payment.toResponse(
    loanCode: String? = null,
    lenderName: String? = null,
    recordedByName: String? = null,
    periodNumber: Int? = null,
    allocations: List<PaymentAllocationItem> = emptyList(),
) = PaymentResponse(
    id = id.toString(),
    repaymentScheduleId = repaymentScheduleId.toString(),
    loanId = loanId.toString(),
    loanCode = loanCode,
    lenderName = lenderName,
    periodNumber = periodNumber,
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
    recordedByName = recordedByName,
    allocations = allocations,
    createdAt = createdAt.toString()
)
