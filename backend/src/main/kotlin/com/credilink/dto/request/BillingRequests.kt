package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull

data class CreateCheckoutRequest(
    @field:NotBlank val targetTier: String,
    @field:NotBlank val currency: String
)
