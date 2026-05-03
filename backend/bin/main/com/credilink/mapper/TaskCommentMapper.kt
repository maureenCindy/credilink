package com.credilink.mapper

import com.credilink.dto.response.TaskCommentResponse
import com.credilink.entity.TaskComment

fun TaskComment.toResponse(
    authorName: String? = null
) = TaskCommentResponse(
    id = id.toString(),
    taskId = taskId.toString(),
    authorId = authorId.toString(),
    authorName = authorName,
    content = content!!,
    createdAt = createdAt.toString(),
    updatedAt = updatedAt.toString()
)
