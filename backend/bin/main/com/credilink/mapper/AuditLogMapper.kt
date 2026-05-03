package com.credilink.mapper

import com.credilink.dto.response.AuditLogResponse
import com.credilink.entity.AuditLog

fun AuditLog.toResponse() = AuditLogResponse(
    id = id.toString(),
    userId = userId?.toString(),
    action = action!!.name,
    entityType = entityType!!,
    entityId = entityId?.toString(),
    description = description,
    beforeState = beforeState,
    afterState = afterState,
    createdAt = createdAt.toString()
)
