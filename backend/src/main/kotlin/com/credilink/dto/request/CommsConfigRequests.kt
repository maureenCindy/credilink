package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class SaveEmailConfigRequest(
    val provider: String = "SMTP",

    @field:NotBlank(message = "SMTP host is required")
    val smtpHost: String,

    val smtpPort: Int = 587,

    @field:NotBlank(message = "SMTP username is required")
    val smtpUsername: String,

    @field:NotBlank(message = "SMTP password is required")
    val smtpPassword: String,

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
