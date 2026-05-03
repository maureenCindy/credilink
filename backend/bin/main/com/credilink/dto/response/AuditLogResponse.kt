package com.credilink.dto.response

data class AuditLogResponse(
    val id: String,
    val userId: String?,
    val action: String,
    val entityType: String,
    val entityId: String?,
    val description: String?,
    val beforeState: String?,
    val afterState: String?,
    val createdAt: String
)
