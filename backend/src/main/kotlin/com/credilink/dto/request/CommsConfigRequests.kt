package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class SaveEmailConfigRequest(
    val provider: String = "SMTP",

    // SMTP fields
    val smtpHost: String? = null,
    val smtpPort: Int = 587,
    val smtpUsername: String? = null,
    val smtpPassword: String? = null,

    // Resend fields
    val resendApiKey: String? = null,
    val resendFromAddress: String? = null,
    val resendFromName: String? = null,

    // Common fields
    val fromAddress: String? = null,
    val fromName: String? = null,
    val enabled: Boolean = true
)

data class SaveSmsConfigRequest(
    @field:NotBlank(message = "Webhook URL is required")
    val webhookUrl: String,

    val httpMethod: String = "POST",
    val headers: String? = null,
    val bodyTemplate: String? = null,
    val fromName: String? = null,
    val enabled: Boolean = true
)
