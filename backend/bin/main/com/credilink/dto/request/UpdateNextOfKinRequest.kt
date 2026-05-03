package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class UpdateNextOfKinRequest(
    @field:NotBlank @field:Size(max = 255, message = "Full name must be at most 255 characters") val fullName: String,
    @field:NotBlank @field:Size(max = 255, message = "Relationship must be at most 255 characters") val relationship: String,
    @field:NotBlank @field:Size(max = 30, message = "Phone must be at most 30 characters") val phone: String,
    @field:Size(max = 320, message = "Email must be at most 320 characters") val email: String? = null,
    @field:Size(max = 500, message = "Physical address must be at most 500 characters") val physicalAddress: String? = null
)
