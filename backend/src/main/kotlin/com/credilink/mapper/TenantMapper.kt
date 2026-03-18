package com.credilink.mapper

import com.credilink.dto.response.TenantResponse
import com.credilink.dto.response.TenantSummaryResponse
import com.credilink.entity.Tenant

fun Tenant.toResponse() = TenantResponse(
    id = id.toString(),
    name = name!!,
    slug = slug!!,
    subscriptionTier = subscriptionTier!!.name,
    status = status!!.name,
    country = country,
    timezone = timezone,
    currency = preferredCurrency,
    notificationChannel = notificationChannel,
    dateFormat = dateFormat,
    numberFormat = numberFormat,
    agreementMode = agreementMode,
    allowExternalUpload = allowExternalUpload,
    agreementTemplateFileName = agreementTemplateFileName,
    agreementTemplateUploadedAt = agreementTemplateUploadedAt?.toString(),
    onboardingCompleted = onboardingCompleted,
    brandColor = brandColor,
    logoUrl = logoUrl,
    createdAt = createdAt.toString(),
)

fun Tenant.toSummary() = TenantSummaryResponse(
    id = id.toString(),
    name = name!!,
    slug = slug!!,
    subscriptionTier = subscriptionTier!!.name,
    onboardingCompleted = onboardingCompleted,
)
