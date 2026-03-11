package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class AcceptInviteRequest(
    @field:NotBlank
    val token: String,

    val firstName: String? = null,
    val lastName: String? = null
)
