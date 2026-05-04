package com.credilink.controller

import com.credilink.dto.request.RejectPaymentRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.FinanceDashboardResponse
import com.credilink.dto.response.PaymentResponse
import com.credilink.enums.PaymentMethod
import com.credilink.enums.PaymentStatus
import com.credilink.iam.AuthContext
import com.credilink.service.PaymentService
import dev.mpofusindie.iam.security.RequiresPermission
import jakarta.validation.Valid
import org.springframework.core.io.Resource
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.time.LocalDate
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
        @RequestParam(required = false) method: PaymentMethod?,
        @RequestParam(required = false) loanId: UUID?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) dateFrom: LocalDate?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) dateTo: LocalDate?,
        @RequestParam(required = false) search: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<PaymentResponse>>> {
        val auth = AuthContext.current()
        val (payments, pagination) = paymentService.getPayments(
            tenantId = auth.tenantId,
            status = status,
            pageable = pageable,
            portfolioId = portfolioId,
            search = search,
            method = method,
            loanId = loanId,
            dateFrom = dateFrom,
            dateTo = dateTo,
        )
        return ResponseEntity.ok(
            ApiResponse(data = payments, message = "Success", status = 200, pagination = pagination)
        )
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
        val auth = AuthContext.current()
        val payments = paymentService.getPaymentsByLoan(loanId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = payments, message = "Success", status = 200))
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

    /**
     * Drop an uploaded-but-unused proof file. Called when the user clicks "Remove" on a
     * proof they uploaded before submitting the form. Refuses to delete proofs already
     * attached to a saved Payment — that path is for the abandon-orphan case only.
     *
     * Path is sent in the body to avoid URL-encoding pain (R2 keys contain slashes and
     * spaces from original filenames).
     */
    @DeleteMapping("/upload-proof")
    @RequiresPermission(resource = "payments", action = "create")
    fun deleteOrphanProof(
        @RequestBody body: Map<String, String>
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        val path = body["path"] ?: throw com.credilink.exception.BadRequestException("path is required")
        paymentService.deleteOrphanProof(auth.tenantId, path)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Proof removed", status = 200))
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
