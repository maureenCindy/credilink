package com.credilink.controller

import com.credilink.dto.request.CreateLenderPaymentMethodRequest
import com.credilink.dto.request.UpdateLenderPaymentMethodRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.LenderPaymentMethodResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.LenderPaymentMethodService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/lenders/{lenderId}/payment-methods")
class LenderPaymentMethodController(
    private val paymentMethodService: LenderPaymentMethodService
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPaymentMethods(
        @PathVariable lenderId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<LenderPaymentMethodResponse>>> {
        val methods = paymentMethodService.getPaymentMethods(lenderId, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = methods, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPaymentMethod(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LenderPaymentMethodResponse>> {
        val method = paymentMethodService.getPaymentMethod(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = method, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createPaymentMethod(
        @PathVariable lenderId: UUID,
        @Valid @RequestBody request: CreateLenderPaymentMethodRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LenderPaymentMethodResponse>> {
        val method = paymentMethodService.createPaymentMethod(lenderId, user.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = method, message = "Payment method added", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updatePaymentMethod(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateLenderPaymentMethodRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LenderPaymentMethodResponse>> {
        val method = paymentMethodService.updatePaymentMethod(id, user.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = method, message = "Payment method updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun deletePaymentMethod(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        paymentMethodService.deletePaymentMethod(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Payment method deleted", status = 200))
    }
}
