package com.credilink.dto.response

data class LoanCommentResponse(
    val id: String,
    val loanId: String,
    val authorId: String,
    val authorName: String?,
    val content: String,
    val createdAt: String,
    val updatedAt: String,
    /** Whether this comment was edited after creation (createdAt != updatedAt). */
    val edited: Boolean,
)
