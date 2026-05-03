package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.enums.NotificationEventCategory
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationOffsetMode
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

data class NotificationEventDefinitionResponse(
    val eventType: NotificationEventType,
    val label: String,
    val category: NotificationEventCategory,
    val offsetMode: NotificationOffsetMode,
    val defaultOffsetDays: Int?
)

@RestController
@RequestMapping("/api/v1/notification-events")
class NotificationEventController {

    @GetMapping
    fun getNotificationEvents(): ResponseEntity<ApiResponse<List<NotificationEventDefinitionResponse>>> {
        val events = NotificationEventType.entries.filter { it.configurable }.map {
            NotificationEventDefinitionResponse(
                eventType = it,
                label = it.label,
                category = it.category,
                offsetMode = it.offsetMode,
                defaultOffsetDays = it.defaultOffsetDays
            )
        }
        return ResponseEntity.ok(ApiResponse(data = events, message = "Success", status = 200))
    }
}
