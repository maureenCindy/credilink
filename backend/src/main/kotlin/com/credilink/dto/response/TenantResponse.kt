package com.credilink.dto.response

data class TenantResponse(
    val id: String,
    val name: String,
    val slug: String,
    val subscriptionTier: String,
    val status: String,
    val createdAt: String
)
