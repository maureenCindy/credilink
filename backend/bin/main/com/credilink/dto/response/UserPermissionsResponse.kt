package com.credilink.dto.response

data class UserPermissionsResponse(
    val role: String,
    val isFullAccess: Boolean,
    val staffGroupId: String?,
    val staffGroupName: String?,
    val featureAccess: Map<String, EntityAccessResponse>,
    val fieldVisibility: Map<String, String>
)

data class EntityAccessResponse(
    val enabled: Boolean,
    val actions: List<String>
)
