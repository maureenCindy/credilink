package com.credilink.dto.request

import com.credilink.enums.PreferredChannel
import jakarta.validation.Valid
import jakarta.validation.constraints.*

data class CreateInvestorRequest(
    @field:NotBlank val surname: String,
    @field:NotBlank val firstName: String,
    val nationalId: String? = null,
    val nationality: String? = null,
    val dateOfBirth: String? = null,
    @field:NotBlank @field:Email val email: String,
    @field:NotBlank val phone: String,
    val physicalAddress: String? = null,
    @field:NotBlank val preferredCurrency: String = "USD",
    val preferredChannel: PreferredChannel = PreferredChannel.EMAIL,
    val bankName: String? = null,
    val bankAccountNumber: String? = null,
    val bankBranchCode: String? = null,
    val taxId: String? = null,
    @field:Valid val nextOfKin: CreateNextOfKinRequest
)

data class CreateNextOfKinRequest(
    @field:NotBlank val fullName: String,
    @field:NotBlank val relationship: String,
    @field:NotBlank val phone: String,
    val email: String? = null,
    val physicalAddress: String? = null
)
