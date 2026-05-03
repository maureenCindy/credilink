package com.credilink.dto.response

data class LenderPaymentMethodResponse(
    val id: String,
    val lenderId: String,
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
    val lenderName: String,
    val lenderEmail: String?,
    val lenderPhone: String?,
    val paymentMethods: List<LenderPaymentMethodResponse>,
    /** Cross-account reference text (e.g. "Use loan code as reference"). Optional. */
    val reference: String? = null,
    /** Free-form notes about how to pay this lender. Optional. */
    val notes: String? = null,
)
