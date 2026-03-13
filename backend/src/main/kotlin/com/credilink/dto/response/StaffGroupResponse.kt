package com.credilink.dto.response

data class StaffGroupResponse(
    val id: String,
    val name: String,
    val description: String?,
    val colour: String,
    val isSystem: Boolean,
    val featureAccess: Map<String, Map<String, Any>>,
    val fieldVisibility: Map<String, String>,
    val members: List<StaffGroupMemberResponse>,
    val assignedStaffCount: Long,
    val createdAt: String,
)

data class StaffGroupMemberResponse(
    val id: String,
    val userId: String,
    val userName: String?,
    val role: String?,
    val joinedAt: String?,
)
