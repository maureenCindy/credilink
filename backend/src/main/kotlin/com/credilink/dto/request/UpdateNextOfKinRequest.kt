package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class UpdateNextOfKinRequest(
    @field:NotBlank val fullName: String,
    @field:NotBlank val relationship: String,
    @field:NotBlank val phone: String,
    val email: String? = null,
    val physicalAddress: String? = null
)
