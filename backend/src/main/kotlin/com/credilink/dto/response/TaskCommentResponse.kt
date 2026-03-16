package com.credilink.dto.response

data class TaskCommentResponse(
    val id: String,
    val taskId: String,
    val authorId: String,
    val authorName: String?,
    val content: String,
    val createdAt: String,
    val updatedAt: String
)
