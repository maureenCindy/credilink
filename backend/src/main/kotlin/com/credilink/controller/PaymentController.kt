package com.credilink.controller

import com.credilink.dto.request.RecordPaymentRequest
import com.credilink.dto.request.RejectPaymentRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.FinanceDashboardResponse
import com.credilink.dto.response.PaymentResponse
import com.credilink.enums.PaymentStatus
import com.credilink.security.CustomUserDetails
import com.credilink.exception.ForbiddenException
import com.credilink.service.PaymentService
import com.credilink.service.StaffPermissionService
import jakarta.validation.Valid
import org.springframework.core.io.Resource
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/payments")
class PaymentController(
    private val paymentService: PaymentService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun requireAccess(user: CustomUserDetails, entity: String, action: String) {
        if (!staffPermissionService.hasAccess(user.id, user.tenantId, user.role, entity, action)) {
            throw ForbiddenException("You do not have permission to perform this action")
        }
    }


    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPayments(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) status: PaymentStatus?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<PaymentResponse>>> {
        requireAccess(user, "payments", "View")
        val (payments, pagination) = paymentService.getPayments(user.tenantId, status, pageable)
        return ResponseEntity.ok(
            ApiResponse(data = payments, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPayment(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        requireAccess(user, "payments", "View")
        val payment = paymentService.getPayment(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Success", status = 200))
    }

    @GetMapping("/loan/{loanId}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPaymentsByLoan(
        @PathVariable loanId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<PaymentResponse>>> {
        requireAccess(user, "payments", "View")
        val payments = paymentService.getPaymentsByLoan(loanId)
        return ResponseEntity.ok(ApiResponse(data = payments, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun recordPayment(
        @Valid @RequestBody request: RecordPaymentRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        requireAccess(user, "repayments", "Record Payment")
        val payment = paymentService.recordPayment(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = payment, message = "Payment recorded successfully", status = 201))
    }

    @PatchMapping("/{id}/approve")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun approvePayment(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        requireAccess(user, "payments", "Approve")
        val payment = paymentService.approvePayment(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Payment approved", status = 200))
    }

    @PatchMapping("/{id}/reject")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun rejectPayment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: RejectPaymentRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        requireAccess(user, "payments", "Reject")
        val payment = paymentService.rejectPayment(id, user.tenantId, user.id, request.reason)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Payment rejected", status = 200))
    }

    @PostMapping("/upload-proof")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun uploadProof(
        @RequestParam("file") file: MultipartFile,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Map<String, String>>> {
        requireAccess(user, "repayments", "Upload Proof")
        val path = paymentService.uploadProof(user.tenantId, file)
        return ResponseEntity.ok(
            ApiResponse(data = mapOf("path" to path), message = "Proof uploaded", status = 200)
        )
    }

    @GetMapping("/{id}/proof/download")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun downloadProof(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<Resource> {
        requireAccess(user, "payments", "View")
        val (resource, fileName) = paymentService.downloadProof(id, user.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"$fileName\"")
            .body(resource)
    }

    @GetMapping("/dashboard")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getFinanceDashboard(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<FinanceDashboardResponse>> {
        requireAccess(user, "payments", "View")
        val dashboard = paymentService.getFinanceDashboard(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }
}
