package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class AcceptInviteRequest(
    @field:NotBlank
    @field:Size(max = 500, message = "Token must be at most 500 characters")
    val token: String,

    @field:Size(max = 255, message = "First name must be at most 255 characters")
    val firstName: String? = null,
    @field:Size(max = 255, message = "Last name must be at most 255 characters")
    val lastName: String? = null
)
