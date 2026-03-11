package com.credilink.dto.response

data class AuthResponse(
    val accessToken: String,
    val refreshToken: String,
    val expiresIn: Long,
    val user: UserResponse,
    val tenant: TenantSummaryResponse
)

data class TenantSummaryResponse(
    val id: String,
    val name: String,
    val slug: String,
    val subscriptionTier: String,
    val onboardingCompleted: Boolean
)
