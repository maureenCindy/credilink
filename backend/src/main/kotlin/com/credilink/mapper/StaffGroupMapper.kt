package com.credilink.mapper

import com.credilink.dto.response.StaffGroupMemberResponse
import com.credilink.dto.response.StaffGroupResponse
import com.credilink.entity.StaffGroup
import com.credilink.entity.StaffGroupMember
import com.credilink.entity.User

fun StaffGroup.toResponse(memberUsers: Map<java.util.UUID, User> = emptyMap(), assignedStaffCount: Long = 0) = StaffGroupResponse(
    id = id.toString(),
    name = name!!,
    description = description,
    colour = colour,
    isSystem = isSystem,
    featureAccess = featureAccess,
    fieldVisibility = fieldVisibility,
    members = members.map { it.toResponse(memberUsers[it.userId]) },
    assignedStaffCount = assignedStaffCount,
    createdAt = createdAt.toString(),
)

fun StaffGroupMember.toResponse(user: User? = null) = StaffGroupMemberResponse(
    id = id.toString(),
    userId = userId.toString(),
    userName = user?.let { "${it.firstName} ${it.lastName}" },
    role = user?.role?.name,
    joinedAt = joinedAt?.toString(),
)
