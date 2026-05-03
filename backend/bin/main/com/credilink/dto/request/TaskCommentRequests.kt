package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateTaskCommentRequest(
    @field:NotBlank(message = "Content is required")
    @field:Size(max = 2000, message = "Content must be at most 2000 characters")
    val content: String
)

data class UpdateTaskCommentRequest(
    @field:NotBlank(message = "Content is required")
    @field:Size(max = 2000, message = "Content must be at most 2000 characters")
    val content: String
)
