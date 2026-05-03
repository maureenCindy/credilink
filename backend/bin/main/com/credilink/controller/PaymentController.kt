package com.credilink.controller

import com.credilink.dto.request.RecordPaymentRequest
import com.credilink.dto.request.RejectPaymentRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.FinanceDashboardResponse
import com.credilink.dto.response.PaymentResponse
import com.credilink.enums.PaymentStatus
import com.credilink.iam.AuthContext
import com.credilink.service.PaymentService
import dev.mpofusindie.iam.security.RequiresPermission
import jakarta.validation.Valid
import org.springframework.core.io.Resource
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/payments")
class PaymentController(
    private val paymentService: PaymentService
) {

    @GetMapping
    @RequiresPermission(resource = "payments", action = "read")
    fun getPayments(
        @RequestParam(required = false) status: PaymentStatus?,
        @RequestParam(required = false) search: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<PaymentResponse>>> {
        val auth = AuthContext.current()
        val (payments, pagination) = paymentService.getPayments(auth.tenantId, status, pageable, portfolioId = portfolioId, search = search)
        return ResponseEntity.ok(
            ApiResponse(data = payments, message = "Success", status = 200, pagination = pagination)
        )
    }

    @GetMapping("/summary")
    @RequiresPermission(resource = "payments", action = "read")
    fun getPaymentSummary(): ResponseEntity<ApiResponse<com.credilink.dto.response.PaymentSummaryResponse>> {
        val auth = AuthContext.current()
        val summary = paymentService.getPaymentSummary(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = summary, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @RequiresPermission(resource = "payments", action = "read")
    fun getPayment(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        val auth = AuthContext.current()
        val payment = paymentService.getPayment(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Success", status = 200))
    }

    @GetMapping("/loan/{loanId}")
    @RequiresPermission(resource = "payments", action = "read")
    fun getPaymentsByLoan(
        @PathVariable loanId: UUID
    ): ResponseEntity<ApiResponse<List<PaymentResponse>>> {
        val payments = paymentService.getPaymentsByLoan(loanId)
        return ResponseEntity.ok(ApiResponse(data = payments, message = "Success", status = 200))
    }

    @PostMapping
    @RequiresPermission(resource = "payments", action = "create")
    fun recordPayment(
        @Valid @RequestBody request: RecordPaymentRequest
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        val auth = AuthContext.current()
        val payment = paymentService.recordPayment(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = payment, message = "Payment recorded successfully", status = 201))
    }

    @PutMapping("/{id}")
    @RequiresPermission(resource = "payments", action = "update")
    fun updateRepayment(
        @PathVariable id: java.util.UUID,
        @Valid @RequestBody request: com.credilink.dto.request.RecordRepaymentRequest,
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        val auth = AuthContext.current()
        val payment = paymentService.editRepayment(id, auth.tenantId, request, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Repayment updated", status = 200))
    }

    @DeleteMapping("/{id}")
    @RequiresPermission(resource = "payments", action = "delete")
    fun deleteRepayment(@PathVariable id: java.util.UUID): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        paymentService.deleteRepayment(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Repayment deleted", status = 200))
    }

    @PatchMapping("/{id}/verify")
    @RequiresPermission(resource = "payments", action = "approve")
    fun verifyPayment(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        val auth = AuthContext.current()
        val payment = paymentService.approvePayment(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Payment verified", status = 200))
    }

    @PatchMapping("/{id}/dispute")
    @RequiresPermission(resource = "payments", action = "reject")
    fun disputePayment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: RejectPaymentRequest
    ): ResponseEntity<ApiResponse<PaymentResponse>> {
        val auth = AuthContext.current()
        val payment = paymentService.rejectPayment(id, auth.tenantId, auth.userId, request.reason)
        return ResponseEntity.ok(ApiResponse(data = payment, message = "Payment disputed", status = 200))
    }

    @PostMapping("/upload-proof")
    @RequiresPermission(resource = "payments", action = "create")
    fun uploadProof(
        @RequestParam("file") file: MultipartFile
    ): ResponseEntity<ApiResponse<Map<String, String>>> {
        val auth = AuthContext.current()
        val path = paymentService.uploadProof(auth.tenantId, file)
        return ResponseEntity.ok(
            ApiResponse(data = mapOf("path" to path), message = "Proof uploaded", status = 200)
        )
    }

    @GetMapping("/{id}/proof/download")
    @RequiresPermission(resource = "payments", action = "read")
    fun downloadProof(
        @PathVariable id: UUID
    ): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        val (resource, fileName) = paymentService.downloadProof(id, auth.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"$fileName\"")
            .body(resource)
    }

    @GetMapping("/dashboard")
    @RequiresPermission(resource = "payments", action = "read")
    fun getFinanceDashboard(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<FinanceDashboardResponse>> {
        val auth = AuthContext.current()
        val dashboard = paymentService.getFinanceDashboard(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = dashboard, message = "Success", status = 200))
    }
}
