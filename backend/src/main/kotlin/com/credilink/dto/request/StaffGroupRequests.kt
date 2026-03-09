package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateStaffGroupRequest(
    @field:NotBlank(message = "Group name is required")
    @field:Size(max = 100, message = "Group name must be at most 100 characters")
    val name: String,

    val description: String? = null,

    val memberIds: List<String> = emptyList(),

    val permissions: List<String> = emptyList()
)

data class UpdateStaffGroupRequest(
    @field:NotBlank(message = "Group name is required")
    @field:Size(max = 100, message = "Group name must be at most 100 characters")
    val name: String,

    val description: String? = null,

    val memberIds: List<String> = emptyList(),

    val permissions: List<String> = emptyList()
)
