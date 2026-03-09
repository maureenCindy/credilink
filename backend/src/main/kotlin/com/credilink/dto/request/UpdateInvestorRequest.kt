package com.credilink.dto.request

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotEmpty

data class UpdateInvestorRequest(
    @field:NotBlank @field:Email val email: String,
    @field:NotBlank val phone: String,
    val physicalAddress: String? = null,
    @field:NotEmpty val preferredCurrencies: List<String>,
    @field:NotEmpty val preferredChannels: List<String>,
    val bankName: String? = null,
    val bankAccountNumber: String? = null,
    val bankBranchCode: String? = null,
    val taxId: String? = null
)
