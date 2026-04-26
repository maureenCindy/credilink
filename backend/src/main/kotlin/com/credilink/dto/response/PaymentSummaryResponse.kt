package com.credilink.dto.response

data class PaymentSummaryResponse(
    val totalPaid: String,
    val paidThisMonth: String,
    val count: Long,
)
