package com.credilink.dto.request

import jakarta.validation.constraints.Pattern

data class UpdateProfileRequest(
    @field:Pattern(regexp = "^\\+?[0-9\\s\\-()]{7,20}$", message = "Invalid phone number format")
    val phone: String?
)
