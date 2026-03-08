package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class AcceptInviteRequest(
    @field:NotBlank(message = "Invite token is required")
    val token: String,

    @field:NotBlank(message = "Password is required")
    @field:Size(min = 8, max = 100)
    val password: String
)
