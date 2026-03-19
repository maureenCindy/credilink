package com.credilink.dto.response

import java.time.Instant

data class EmailConfigResponse(
    val id: String,
    val provider: String,
    val smtpHost: String?,
    val smtpPort: Int?,
    val smtpUsername: String?,
    val fromAddress: String?,
    val fromName: String?,
    val resendFromAddress: String?,
    val resendFromName: String?,
    val enabled: Boolean,
    val verified: Boolean,
    val createdAt: Instant?,
    val updatedAt: Instant?
)

data class SmsConfigResponse(
    val id: String,
    val webhookUrl: String?,
    val httpMethod: String,
    val headers: String?,
    val bodyTemplate: String?,
    val fromName: String?,
    val enabled: Boolean,
    val verified: Boolean,
    val createdAt: Instant?,
    val updatedAt: Instant?
)
