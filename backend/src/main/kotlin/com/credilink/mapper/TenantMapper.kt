package com.credilink.mapper

import com.credilink.dto.response.TenantResponse
import com.credilink.dto.response.TenantSummaryResponse
import com.credilink.entity.Tenant

fun Tenant.toResponse() = TenantResponse(
    id = id.toString(),
    name = name!!,
    slug = slug!!,
    subscriptionTier = subscriptionTier.name,
    status = status.name,
    ownerUserId = ownerUserId?.toString(),
    country = country,
    tagline = tagline,
    brandColor = brandColor,
    logoUrl = logoUrl,
    createdAt = createdAt.toString(),
)

fun Tenant.toSummary() = TenantSummaryResponse(
    id = id.toString(),
    name = name!!,
    slug = slug!!,
    subscriptionTier = subscriptionTier.name,
)
