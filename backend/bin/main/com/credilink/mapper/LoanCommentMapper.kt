package com.credilink.mapper

import com.credilink.dto.response.LoanCommentResponse
import com.credilink.entity.LoanComment

fun LoanComment.toResponse(authorName: String? = null) = LoanCommentResponse(
    id = id.toString(),
    loanId = loanId.toString(),
    authorId = authorId.toString(),
    authorName = authorName,
    content = content!!,
    createdAt = createdAt.toString(),
    updatedAt = updatedAt.toString(),
    // Hibernate's @PreUpdate stamp is set even on first save; treat any drift > 1s as a real edit
    // so the UI can display "(edited)" without flickering on benign re-saves.
    edited = ((updatedAt?.toEpochMilli() ?: 0) - (createdAt?.toEpochMilli() ?: 0)) > 1000,
)
