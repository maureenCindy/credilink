package com.credilink.dto.request

import jakarta.validation.Valid
import jakarta.validation.constraints.*

data class CreateInvestorRequest(
    @field:NotBlank val surname: String,
    @field:NotBlank val firstName: String,
    val nationalId: String? = null,
    @field:NotBlank @field:Email val email: String,
    @field:NotBlank val phone: String,
    val physicalAddress: String? = null,
    @field:NotEmpty val preferredCurrencies: List<String> = listOf("KES"),
    @field:NotEmpty val preferredChannels: List<String> = listOf("EMAIL"),
    val bankName: String? = null,
    val bankAccountNumber: String? = null,
    val bankBranchCode: String? = null,
    val taxId: String? = null,
    @field:Valid val nextOfKin: CreateNextOfKinRequest,
    @field:Valid val paymentMethods: List<CreateInvestorPaymentMethodRequest>? = null
)

data class CreateNextOfKinRequest(
    @field:NotBlank val fullName: String,
    @field:NotBlank val relationship: String,
    @field:NotBlank val phone: String,
    val email: String? = null,
    val physicalAddress: String? = null
)
