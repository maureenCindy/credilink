package com.credilink.dto.response

import java.math.BigDecimal

data class PaymentResponse(
    val id: String,
    val repaymentScheduleId: String,
    val loanId: String,
    val loanCode: String?,
    val lenderName: String?,
    val periodNumber: Int?,
    val amount: String,
    val currency: String,
    val exchangeRate: String?,
    val paymentMethod: String?,
    val paymentReference: String?,
    val paymentDate: String,
    val proofOfPaymentPath: String?,
    val status: String,
    val approvedBy: String?,
    val approvedAt: String?,
    val rejectionReason: String?,
    val recordedBy: String,
    val recordedByName: String?,
    val allocations: List<PaymentAllocationItem> = emptyList(),
    val createdAt: String
)

data class PaymentAllocationItem(
    val repaymentScheduleId: String,
    val amount: String,
    val periodNumber: Int? = null,
)

data class FinanceDashboardResponse(
    val pendingApprovals: Long,
    val approvedThisMonth: Long,
    val rejectedThisMonth: Long,
    val totalCollectedThisMonth: BigDecimal,
    val totalOutstanding: BigDecimal,
    val recentPayments: List<PaymentResponse>
)
