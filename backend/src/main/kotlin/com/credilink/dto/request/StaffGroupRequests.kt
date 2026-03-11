package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateStaffGroupRequest(
    @field:NotBlank(message = "Group name is required")
    @field:Size(max = 100, message = "Group name must be at most 100 characters")
    val name: String,

    val description: String? = null,

    val colour: String = "blue",

    val isSystem: Boolean = false,

    val featureAccess: Map<String, EntityAccessPayload> = emptyMap(),

    val fieldVisibility: Map<String, String> = emptyMap(),

    val memberIds: List<String> = emptyList(),
)

data class UpdateStaffGroupRequest(
    @field:NotBlank(message = "Group name is required")
    @field:Size(max = 100, message = "Group name must be at most 100 characters")
    val name: String,

    val description: String? = null,

    val colour: String = "blue",

    val featureAccess: Map<String, EntityAccessPayload> = emptyMap(),

    val fieldVisibility: Map<String, String> = emptyMap(),

    val memberIds: List<String> = emptyList(),
)
