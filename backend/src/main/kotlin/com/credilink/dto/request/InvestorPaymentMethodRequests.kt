package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateInvestorPaymentMethodRequest(
    @field:NotBlank @field:Size(max = 50, message = "Method must be at most 50 characters") val method: String,
    @field:NotBlank @field:Size(max = 255, message = "Label must be at most 255 characters") val label: String,
    @field:Size(max = 255, message = "Account name must be at most 255 characters") val accountName: String? = null,
    @field:Size(max = 255, message = "Account number must be at most 255 characters") val accountNumber: String? = null,
    @field:Size(max = 255, message = "Bank name must be at most 255 characters") val bankName: String? = null,
    @field:Size(max = 50, message = "Branch code must be at most 50 characters") val branchCode: String? = null,
    @field:Size(max = 255, message = "Mobile provider must be at most 255 characters") val mobileProvider: String? = null,
    @field:Size(max = 10, message = "Currency must be at most 10 characters") val currency: String = "KES",
    val isDefault: Boolean = false
)

data class UpdateInvestorPaymentMethodRequest(
    @field:NotBlank @field:Size(max = 50, message = "Method must be at most 50 characters") val method: String,
    @field:NotBlank @field:Size(max = 255, message = "Label must be at most 255 characters") val label: String,
    @field:Size(max = 255, message = "Account name must be at most 255 characters") val accountName: String? = null,
    @field:Size(max = 255, message = "Account number must be at most 255 characters") val accountNumber: String? = null,
    @field:Size(max = 255, message = "Bank name must be at most 255 characters") val bankName: String? = null,
    @field:Size(max = 50, message = "Branch code must be at most 50 characters") val branchCode: String? = null,
    @field:Size(max = 255, message = "Mobile provider must be at most 255 characters") val mobileProvider: String? = null,
    @field:Size(max = 10, message = "Currency must be at most 10 characters") val currency: String = "KES",
    val isDefault: Boolean = false
)
