package com.credilink.dto.response

data class NotificationResponse(
    val id: String,
    val type: String,
    val channel: String,
    val title: String,
    val message: String,
    val referenceType: String?,
    val referenceId: String?,
    val isRead: Boolean,
    val sentAt: String?,
    val deliveryStatus: String,
    val createdAt: String
)

data class UnreadCountResponse(
    val count: Long
)
