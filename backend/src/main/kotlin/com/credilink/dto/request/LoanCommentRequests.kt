package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateLoanCommentRequest(
    @field:NotBlank(message = "Content is required")
    @field:Size(max = 4000, message = "Content must be at most 4000 characters")
    val content: String,
)

data class UpdateLoanCommentRequest(
    @field:NotBlank(message = "Content is required")
    @field:Size(max = 4000, message = "Content must be at most 4000 characters")
    val content: String,
)
