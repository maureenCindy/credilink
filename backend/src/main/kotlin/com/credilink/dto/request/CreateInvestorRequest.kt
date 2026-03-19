package com.credilink.dto.request

import jakarta.validation.Valid
import jakarta.validation.constraints.*

data class CreateInvestorRequest(
    @field:NotBlank @field:Size(max = 255, message = "Surname must be at most 255 characters") val surname: String,
    @field:NotBlank @field:Size(max = 255, message = "First name must be at most 255 characters") val firstName: String,
    @field:Size(max = 50, message = "National ID must be at most 50 characters") val nationalId: String? = null,
    @field:NotBlank @field:Email @field:Size(max = 320, message = "Email must be at most 320 characters") val email: String,
    @field:NotBlank @field:Size(max = 30, message = "Phone must be at most 30 characters") val phone: String,
    @field:Size(max = 500, message = "Physical address must be at most 500 characters") val physicalAddress: String? = null,
    @field:NotEmpty val preferredCurrencies: List<String> = listOf("KES"),
    @field:NotEmpty val preferredChannels: List<String> = listOf("EMAIL"),
    @field:Size(max = 255, message = "Bank name must be at most 255 characters") val bankName: String? = null,
    @field:Size(max = 255, message = "Bank account number must be at most 255 characters") val bankAccountNumber: String? = null,
    @field:Size(max = 50, message = "Bank branch code must be at most 50 characters") val bankBranchCode: String? = null,
    @field:Size(max = 50, message = "Tax ID must be at most 50 characters") val taxId: String? = null,
    @field:Valid val nextOfKin: CreateNextOfKinRequest,
    @field:Valid val paymentMethods: List<CreateInvestorPaymentMethodRequest>? = null
)

data class CreateNextOfKinRequest(
    @field:NotBlank @field:Size(max = 255, message = "Full name must be at most 255 characters") val fullName: String,
    @field:NotBlank @field:Size(max = 255, message = "Relationship must be at most 255 characters") val relationship: String,
    @field:NotBlank @field:Size(max = 30, message = "Phone must be at most 30 characters") val phone: String,
    @field:Size(max = 320, message = "Email must be at most 320 characters") val email: String? = null,
    @field:Size(max = 500, message = "Physical address must be at most 500 characters") val physicalAddress: String? = null
)
