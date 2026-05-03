package com.credilink.dto.response

data class TenantAccountResponse(
    val userId: String,
    val tenantId: String,
    val tenantName: String,
    val role: String
)
