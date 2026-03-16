package com.credilink.dto.response

data class InvestorPaymentMethodResponse(
    val id: String,
    val investorId: String,
    val method: String,
    val label: String,
    val accountName: String?,
    val accountNumber: String?,
    val bankName: String?,
    val branchCode: String?,
    val mobileProvider: String?,
    val currency: String,
    val isDefault: Boolean,
    val createdAt: String,
    val updatedAt: String
)

data class PaymentInstructionsResponse(
    val investorName: String,
    val investorEmail: String?,
    val investorPhone: String?,
    val paymentMethods: List<InvestorPaymentMethodResponse>
)
