package com.credilink.dto.response

data class TaskReminderResponse(
    val id: String,
    val taskId: String,
    val scheduledAt: String,
    val sentAt: String?,
    val channel: String,
    val createdAt: String
)
