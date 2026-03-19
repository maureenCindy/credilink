package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class SaveEmailConfigRequest(
    @field:Size(max = 50, message = "Provider must be at most 50 characters")
    val provider: String = "SMTP",

    // SMTP fields
    @field:Size(max = 255, message = "SMTP host must be at most 255 characters")
    val smtpHost: String? = null,
    val smtpPort: Int = 587,
    @field:Size(max = 255, message = "SMTP username must be at most 255 characters")
    val smtpUsername: String? = null,
    @field:Size(max = 500, message = "SMTP password must be at most 500 characters")
    val smtpPassword: String? = null,

    // Resend fields
    @field:Size(max = 500, message = "Resend API key must be at most 500 characters")
    val resendApiKey: String? = null,
    @field:Size(max = 320, message = "Resend from address must be at most 320 characters")
    val resendFromAddress: String? = null,
    @field:Size(max = 255, message = "Resend from name must be at most 255 characters")
    val resendFromName: String? = null,

    // Common fields
    @field:Size(max = 320, message = "From address must be at most 320 characters")
    val fromAddress: String? = null,
    @field:Size(max = 255, message = "From name must be at most 255 characters")
    val fromName: String? = null,
    val enabled: Boolean = true
)

data class SaveSmsConfigRequest(
    @field:NotBlank(message = "Webhook URL is required")
    @field:Size(max = 2048, message = "Webhook URL must be at most 2048 characters")
    val webhookUrl: String,

    @field:Size(max = 10, message = "HTTP method must be at most 10 characters")
    val httpMethod: String = "POST",
    @field:Size(max = 2000, message = "Headers must be at most 2000 characters")
    val headers: String? = null,
    @field:Size(max = 2000, message = "Body template must be at most 2000 characters")
    val bodyTemplate: String? = null,
    @field:Size(max = 255, message = "From name must be at most 255 characters")
    val fromName: String? = null,
    val enabled: Boolean = true
)
