package com.credilink.controller

import com.credilink.dto.request.CreateLenderPaymentMethodRequest
import com.credilink.dto.request.UpdateLenderPaymentMethodRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.LenderPaymentMethodResponse
import com.credilink.iam.AuthContext
import com.credilink.service.LenderPaymentMethodService
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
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
        @PathVariable lenderId: UUID
    ): ResponseEntity<ApiResponse<List<LenderPaymentMethodResponse>>> {
        val auth = AuthContext.current()
        val methods = paymentMethodService.getPaymentMethods(lenderId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = methods, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPaymentMethod(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LenderPaymentMethodResponse>> {
        val auth = AuthContext.current()
        val method = paymentMethodService.getPaymentMethod(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = method, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createPaymentMethod(
        @PathVariable lenderId: UUID,
        @Valid @RequestBody request: CreateLenderPaymentMethodRequest
    ): ResponseEntity<ApiResponse<LenderPaymentMethodResponse>> {
        val auth = AuthContext.current()
        val method = paymentMethodService.createPaymentMethod(lenderId, auth.tenantId, request)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = method, message = "Payment method added", status = 201))
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updatePaymentMethod(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateLenderPaymentMethodRequest
    ): ResponseEntity<ApiResponse<LenderPaymentMethodResponse>> {
        val auth = AuthContext.current()
        val method = paymentMethodService.updatePaymentMethod(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = method, message = "Payment method updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun deletePaymentMethod(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        paymentMethodService.deletePaymentMethod(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Payment method deleted", status = 200))
    }
}
