package com.credilink.mapper

import com.credilink.dto.response.NotificationResponse
import com.credilink.entity.Notification

fun Notification.toResponse() = NotificationResponse(
    id = id.toString(),
    type = type!!.name,
    channel = channel!!.name,
    title = title!!,
    message = message!!,
    referenceType = referenceType,
    referenceId = referenceId?.toString(),
    isRead = isRead,
    sentAt = sentAt?.toString(),
    deliveryStatus = deliveryStatus.name,
    createdAt = createdAt.toString()
)
