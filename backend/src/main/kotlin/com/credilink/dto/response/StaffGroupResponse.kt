package com.credilink.dto.response

data class StaffGroupResponse(
    val id: String,
    val name: String,
    val description: String?,
    val permissions: List<String>,
    val members: List<StaffGroupMemberResponse>,
    val createdAt: String
)

data class StaffGroupMemberResponse(
    val id: String,
    val userId: String,
    val userName: String?,
    val role: String?,
    val joinedAt: String?
)
