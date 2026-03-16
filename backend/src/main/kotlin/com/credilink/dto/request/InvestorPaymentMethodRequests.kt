package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class CreateInvestorPaymentMethodRequest(
    @field:NotBlank val method: String,
    @field:NotBlank val label: String,
    val accountName: String? = null,
    val accountNumber: String? = null,
    val bankName: String? = null,
    val branchCode: String? = null,
    val mobileProvider: String? = null,
    val currency: String = "KES",
    val isDefault: Boolean = false
)

data class UpdateInvestorPaymentMethodRequest(
    @field:NotBlank val method: String,
    @field:NotBlank val label: String,
    val accountName: String? = null,
    val accountNumber: String? = null,
    val bankName: String? = null,
    val branchCode: String? = null,
    val mobileProvider: String? = null,
    val currency: String = "KES",
    val isDefault: Boolean = false
)
