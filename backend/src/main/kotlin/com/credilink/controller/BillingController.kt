package com.credilink.controller

import com.credilink.dto.request.CreateCheckoutRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.BillingTransactionResponse
import com.credilink.dto.response.CheckoutResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.SubscriptionPlanResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.BillingService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/billing")
class BillingController(
    private val billingService: BillingService
) {

    @GetMapping("/plans")
    @PreAuthorize("hasRole('OWNER')")
    fun getPlans(): ResponseEntity<ApiResponse<List<SubscriptionPlanResponse>>> {
        val plans = billingService.getPlans()
        return ResponseEntity.ok(
            ApiResponse(data = plans, message = "Plans retrieved successfully", status = 200)
        )
    }

    @PostMapping("/checkout")
    @PreAuthorize("hasRole('OWNER')")
    fun createCheckout(
        @AuthenticationPrincipal user: CustomUserDetails,
        @Valid @RequestBody request: CreateCheckoutRequest
    ): ResponseEntity<ApiResponse<CheckoutResponse>> {
        val checkout = billingService.createCheckout(user.tenantId, user.id, request)
        return ResponseEntity.ok(
            ApiResponse(data = checkout, message = "Checkout created successfully", status = 200)
        )
    }

    @PostMapping("/webhook")
    fun handleWebhook(
        @RequestBody payload: String,
        @RequestHeader("X-Webhook-Signature", required = false) signature: String?
    ): ResponseEntity<Void> {
        billingService.handleWebhook(payload, signature)
        return ResponseEntity.ok().build()
    }

    @GetMapping("/transactions")
    @PreAuthorize("hasRole('OWNER')")
    fun getTransactions(
        @AuthenticationPrincipal user: CustomUserDetails,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<BillingTransactionResponse>>> {
        val page = billingService.getTransactions(user.tenantId, pageable)
        return ResponseEntity.ok(
            ApiResponse(
                data = page.content,
                message = "Transactions retrieved successfully",
                status = 200,
                pagination = PaginationInfo(
                    page = page.number,
                    size = page.size,
                    totalElements = page.totalElements,
                    totalPages = page.totalPages,
                    isFirst = page.isFirst,
                    isLast = page.isLast
                )
            )
        )
    }
}
