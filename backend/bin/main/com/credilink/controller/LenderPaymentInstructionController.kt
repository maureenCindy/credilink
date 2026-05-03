package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.PaymentInstructionsResponse
import com.credilink.iam.AuthContext
import com.credilink.service.LenderPaymentMethodService
import jakarta.validation.Valid
import jakarta.validation.constraints.Size
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

data class UpsertPaymentInstructionMetaRequest(
    @field:Size(max = 120, message = "Reference must be at most 120 characters")
    val reference: String? = null,
    @field:Size(max = 2000, message = "Notes must be at most 2000 characters")
    val notes: String? = null,
)

/**
 * Parent-level payment-instruction fields for a lender (reference, notes).
 * Account-detail CRUD lives on [LenderPaymentMethodController]; this controller
 * only handles the cross-account fields.
 */
@RestController
@RequestMapping("/api/v1/lenders/{lenderId}/payment-instruction")
class LenderPaymentInstructionController(
    private val paymentMethodService: LenderPaymentMethodService,
) {

    @GetMapping
    fun get(@PathVariable lenderId: UUID): ResponseEntity<ApiResponse<PaymentInstructionsResponse>> {
        val auth = AuthContext.current()
        val resp = paymentMethodService.getPaymentInstructions(lenderId, auth.tenantId)
            ?: throw com.credilink.exception.ResourceNotFoundException("Lender not found")
        return ResponseEntity.ok(ApiResponse(data = resp, message = "Success", status = 200))
    }

    @PutMapping
    fun upsert(
        @PathVariable lenderId: UUID,
        @Valid @RequestBody request: UpsertPaymentInstructionMetaRequest,
    ): ResponseEntity<ApiResponse<PaymentInstructionsResponse>> {
        val auth = AuthContext.current()
        val resp = paymentMethodService.upsertInstructionMeta(
            lenderId, auth.tenantId, request.reference, request.notes,
        )
        return ResponseEntity.ok(ApiResponse(data = resp, message = "Payment instruction updated", status = 200))
    }
}
