package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class CreateTaskCommentRequest(
    @field:NotBlank(message = "Content is required")
    val content: String
)

data class UpdateTaskCommentRequest(
    @field:NotBlank(message = "Content is required")
    val content: String
)
