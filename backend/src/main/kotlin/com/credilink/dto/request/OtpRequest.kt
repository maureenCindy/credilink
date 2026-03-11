package com.credilink.dto.request

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank

data class OtpRequest(
    @field:Email
    @field:NotBlank
    val email: String
)
