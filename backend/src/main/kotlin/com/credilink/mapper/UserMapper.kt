package com.credilink.mapper

import com.credilink.dto.response.UserResponse
import com.credilink.entity.User

fun User.toResponse(role: String = "MEMBER") = UserResponse(
    id = id.toString(),
    email = email!!,
    firstName = firstName!!,
    lastName = lastName!!,
    role = role,
    phone = phone,
    isActive = isActive,
    is2faEnabled = is2faEnabled,
    tenantId = tenantId.toString(),
    lastLoginAt = lastLoginAt?.toString(),
    staffGroupId = null,
    status = status,
    statusReason = null,
    incomeCurrency = incomeCurrency,
    monthlyIncome = monthlyIncome?.toPlainString(),
    monthlyExpenses = monthlyExpenses?.toPlainString(),
    safeInstallmentRatio = safeInstallmentRatio?.toPlainString(),
)
