package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.NotificationResponse
import com.credilink.dto.response.UnreadCountResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.NotificationService
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/notifications")
class NotificationController(
    private val notificationService: NotificationService
) {

    @GetMapping
    fun getNotifications(
        @AuthenticationPrincipal user: CustomUserDetails,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<NotificationResponse>>> {
        val (notifications, pagination) = notificationService.getNotifications(user.id, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = notifications, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/unread-count")
    fun getUnreadCount(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<UnreadCountResponse>> {
        val count = notificationService.getUnreadCount(user.id)
        return ResponseEntity.ok(
            ApiResponse(data = UnreadCountResponse(count), message = "Success", status = 200)
        )
    }

    @PatchMapping("/{id}/read")
    fun markAsRead(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<NotificationResponse>> {
        val notification = notificationService.markAsRead(id, user.id)
        return ResponseEntity.ok(
            ApiResponse(data = notification, message = "Notification marked as read", status = 200)
        )
    }

    @PatchMapping("/read-all")
    fun markAllAsRead(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        val count = notificationService.markAllAsRead(user.id)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "$count notification(s) marked as read", status = 200)
        )
    }
}
