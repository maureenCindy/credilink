package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.NotificationResponse
import com.credilink.dto.response.UnreadCountResponse
import com.credilink.iam.AuthContext
import com.credilink.service.NotificationService
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/notifications")
class NotificationController(
    private val notificationService: NotificationService
) {

    @GetMapping
    fun getNotifications(
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<NotificationResponse>>> {
        val auth = AuthContext.current()
        val (notifications, pagination) = notificationService.getNotifications(auth.userId, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = notifications, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/unread-count")
    fun getUnreadCount(): ResponseEntity<ApiResponse<UnreadCountResponse>> {
        val auth = AuthContext.current()
        val count = notificationService.getUnreadCount(auth.userId)
        return ResponseEntity.ok(
            ApiResponse(data = UnreadCountResponse(count), message = "Success", status = 200)
        )
    }

    @PatchMapping("/{id}/read")
    fun markAsRead(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<NotificationResponse>> {
        val auth = AuthContext.current()
        val notification = notificationService.markAsRead(id, auth.userId)
        return ResponseEntity.ok(
            ApiResponse(data = notification, message = "Notification marked as read", status = 200)
        )
    }

    @PatchMapping("/read-all")
    fun markAllAsRead(): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val count = notificationService.markAllAsRead(auth.userId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "$count notification(s) marked as read", status = 200)
        )
    }
}
