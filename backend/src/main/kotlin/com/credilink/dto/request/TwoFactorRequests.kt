package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class Setup2faResponse(
    val secret: String,
    val qrCodeUri: String
)

data class Verify2faRequest(
    @field:NotBlank(message = "Verification code is required")
    val code: String
)
