package com.credilink.dto.response

data class UserResponse(
    val id: String,
    val email: String,
    val firstName: String,
    val lastName: String,
    val role: String,
    val phone: String?,
    val isActive: Boolean,
    val is2faEnabled: Boolean,
    val tenantId: String,
    val lastLoginAt: String?,
    val staffGroupId: String?,
    val status: String,
    val statusReason: String?,
    val incomeCurrency: String? = null,
    val monthlyIncome: String? = null,
    val monthlyExpenses: String? = null,
    val safeInstallmentRatio: String? = null,
)
