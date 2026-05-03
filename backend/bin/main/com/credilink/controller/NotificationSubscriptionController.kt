package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.CreateNotificationSubscriptionRequest
import com.credilink.service.NotificationSubscriptionResponse
import com.credilink.service.NotificationSubscriptionService
import com.credilink.service.UpdateNotificationSubscriptionRequest
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/notification-subscriptions")
class NotificationSubscriptionController(
    private val notificationSubscriptionService: NotificationSubscriptionService
) {

    @GetMapping
    fun getSubscriptions(
        @PathVariable portfolioId: UUID
    ): ResponseEntity<ApiResponse<List<NotificationSubscriptionResponse>>> {
        val auth = AuthContext.current()
        val subscriptions = notificationSubscriptionService.getSubscriptions(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = subscriptions, message = "Success", status = 200))
    }

    @PostMapping
    fun createSubscription(
        @PathVariable portfolioId: UUID,
        @RequestBody request: CreateNotificationSubscriptionRequest
    ): ResponseEntity<ApiResponse<NotificationSubscriptionResponse>> {
        val auth = AuthContext.current()
        val subscription = notificationSubscriptionService.createSubscription(portfolioId, auth.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = subscription, message = "Notification subscription created", status = 201))
    }

    @PatchMapping("/{subscriptionId}")
    fun updateSubscription(
        @PathVariable portfolioId: UUID,
        @PathVariable subscriptionId: UUID,
        @RequestBody request: UpdateNotificationSubscriptionRequest
    ): ResponseEntity<ApiResponse<NotificationSubscriptionResponse>> {
        val auth = AuthContext.current()
        val subscription = notificationSubscriptionService.updateSubscription(
            portfolioId,
            subscriptionId,
            auth.tenantId,
            request
        )
        return ResponseEntity.ok(ApiResponse(data = subscription, message = "Notification subscription updated", status = 200))
    }

    @DeleteMapping("/{subscriptionId}")
    fun deleteSubscription(
        @PathVariable portfolioId: UUID,
        @PathVariable subscriptionId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        notificationSubscriptionService.deleteSubscription(portfolioId, subscriptionId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Notification subscription deleted", status = 200))
    }
}
