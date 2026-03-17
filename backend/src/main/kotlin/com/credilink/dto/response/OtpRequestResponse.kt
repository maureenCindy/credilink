package com.credilink.dto.response

data class OtpRequestResponse(
    val expiresInSeconds: Int = 600,
    val resendCooldownSeconds: Int = 30,
    val requiresTenantSelection: Boolean = false,
    val tenants: List<TenantAccountResponse>? = null
)
