package com.credilink.controller

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.request.LoanPreviewRequest
import com.credilink.dto.response.*
import com.credilink.iam.AuthContext
import dev.mpofusindie.iam.security.RequiresPermission
import com.credilink.enums.LoanStatus
import com.credilink.service.LoanPreviewService
import com.credilink.service.LoanService
import com.credilink.service.RepaymentService
import com.credilink.service.StaffPermissionService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/loans")
class LoanController(
    private val loanService: LoanService,
    private val repaymentService: RepaymentService,
    private val loanPreviewService: LoanPreviewService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun shaperFor(auth: AuthContext) =
        staffPermissionService.getResponseShaper(auth.userId, auth.tenantId, auth.role)

    @GetMapping
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoans(
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LoanStatus?,
        @PageableDefault(size = 20) pageable: Pageable,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<List<LoanResponse>>> {
        val auth = AuthContext.current()
        val (loans, pagination) = loanService.getLoans(auth.tenantId, search, status, pageable, shaperFor(auth), portfolioId)
        return ResponseEntity.ok(ApiResponse(data = loans, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/status-counts")
    @RequiresPermission(resource = "loans", action = "read")
    fun getStatusCounts(): ResponseEntity<ApiResponse<Map<String, Long>>> {
        val auth = AuthContext.current()
        val counts = loanService.getStatusCounts(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = counts, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.getLoan(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Success", status = 200))
    }

    @PostMapping
    @RequiresPermission(resource = "loans", action = "create")
    fun createLoan(
        @Valid @RequestBody request: CreateLoanRequest
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.createLoan(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = loan, message = "Loan agreement created", status = 201))
    }

    @PatchMapping("/{id}/activate")
    @RequiresPermission(resource = "loans", action = "change_status")
    fun activateLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.activateLoan(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan activated and repayment schedule generated", status = 200))
    }

    @PatchMapping("/{id}/confirm-agreement")
    @RequiresPermission(resource = "loans", action = "change_status")
    fun confirmAgreement(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.confirmAgreement(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Agreement confirmed and loan activated", status = 200))
    }

    @PatchMapping("/{id}/notes")
    @RequiresPermission(resource = "loans", action = "update")
    fun updateNotes(
        @PathVariable id: UUID,
        @RequestBody body: Map<String, String?>
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.updateNotes(id, auth.tenantId, body["notes"], auth.userId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Notes updated", status = 200))
    }

    @PatchMapping("/{id}/close")
    @RequiresPermission(resource = "loans", action = "change_status")
    fun closeLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.closeLoan(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan closed", status = 200))
    }

    @DeleteMapping("/{id}")
    @RequiresPermission(resource = "loans", action = "delete")
    fun deleteLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        loanService.deleteLoan(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Loan deleted successfully", status = 200))
    }

    @PostMapping("/preview")
    fun previewLoan(
        @Valid @RequestBody request: LoanPreviewRequest
    ): ResponseEntity<ApiResponse<LoanPreviewResponse>> {
        val auth = AuthContext.current()
        val preview = loanPreviewService.calculate(auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = preview, message = "Preview calculated successfully", status = 200))
    }

    @GetMapping("/{id}/statement")
    fun getLoanStatement(
        @PathVariable id: UUID
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        val (bytes, filename) = loanService.generateStatement(id, auth.tenantId)
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"$filename\"")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(bytes)
    }

    @GetMapping("/{id}/repayments")
    fun getRepaymentSchedule(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<RepaymentResponse>>> {
        val auth = AuthContext.current()
        val schedule = repaymentService.getSchedule(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = schedule, message = "Success", status = 200))
    }
}
