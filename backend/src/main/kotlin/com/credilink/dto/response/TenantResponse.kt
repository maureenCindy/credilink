package com.credilink.dto.response

data class TenantResponse(
    val id: String,
    val name: String,
    val slug: String,
    val subscriptionTier: String,
    val status: String,
    val country: String?,
    val timezone: String,
    val currency: String,
    val notificationChannel: String,
    val dateFormat: String,
    val numberFormat: String,
    val agreementMode: String,
    val allowExternalUpload: Boolean,
    val agreementTemplateFileName: String?,
    val agreementTemplateUploadedAt: String?,
    val onboardingCompleted: Boolean,
    val brandColor: String,
    val logoUrl: String?,
    val createdAt: String,
)
