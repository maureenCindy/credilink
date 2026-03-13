package com.credilink.mapper

import com.credilink.dto.response.UserResponse
import com.credilink.entity.User

fun User.toResponse() = UserResponse(
    id = id.toString(),
    email = email!!,
    firstName = firstName!!,
    lastName = lastName!!,
    role = role!!.name,
    phone = phone,
    isActive = isActive,
    is2faEnabled = is2faEnabled,
    tenantId = tenantId.toString(),
    lastLoginAt = lastLoginAt?.toString(),
    staffGroupId = staffGroupId?.toString(),
    status = status,
    statusReason = statusReason
)
