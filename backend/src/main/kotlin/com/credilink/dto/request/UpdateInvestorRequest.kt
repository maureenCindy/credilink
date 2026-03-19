package com.credilink.dto.request

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.Size

data class UpdateInvestorRequest(
    @field:NotBlank @field:Email @field:Size(max = 320, message = "Email must be at most 320 characters") val email: String,
    @field:NotBlank @field:Size(max = 30, message = "Phone must be at most 30 characters") val phone: String,
    @field:Size(max = 500, message = "Physical address must be at most 500 characters") val physicalAddress: String? = null,
    @field:NotEmpty val preferredCurrencies: List<String>,
    @field:NotEmpty val preferredChannels: List<String>,
    @field:Size(max = 255, message = "Bank name must be at most 255 characters") val bankName: String? = null,
    @field:Size(max = 255, message = "Bank account number must be at most 255 characters") val bankAccountNumber: String? = null,
    @field:Size(max = 50, message = "Bank branch code must be at most 50 characters") val bankBranchCode: String? = null,
    @field:Size(max = 50, message = "Tax ID must be at most 50 characters") val taxId: String? = null
)
