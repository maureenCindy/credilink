package com.credilink.controller

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.request.LoanPreviewRequest
import com.credilink.dto.response.*
import com.credilink.security.CustomUserDetails
import com.credilink.enums.LoanStatus
import com.credilink.service.LoanPreviewService
import com.credilink.service.LoanService
import com.credilink.service.RepaymentService
import jakarta.validation.Valid
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/loans")
class LoanController(
    private val loanService: LoanService,
    private val repaymentService: RepaymentService,
    private val loanPreviewService: LoanPreviewService
) {
    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoans(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LoanStatus?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<LoanResponse>>> {
        val (loans, pagination) = loanService.getLoans(user.tenantId, search, status, pageable)
        return ResponseEntity.ok(ApiResponse(data = loans, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/status-counts")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getStatusCounts(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Map<String, Long>>> {
        val counts = loanService.getStatusCounts(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = counts, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoan(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.getLoan(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createLoan(
        @Valid @RequestBody request: CreateLoanRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.createLoan(user.tenantId, request, user.id)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = loan, message = "Loan agreement created", status = 201))
    }

    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun activateLoan(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.activateLoan(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan activated and repayment schedule generated", status = 200))
    }

    @PatchMapping("/{id}/confirm-agreement")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun confirmAgreement(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.confirmAgreement(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Agreement confirmed and loan activated", status = 200))
    }

    @PatchMapping("/{id}/notes")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateNotes(
        @PathVariable id: UUID,
        @RequestBody body: Map<String, String?>,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.updateNotes(id, user.tenantId, body["notes"], user.id)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Notes updated", status = 200))
    }

    @PatchMapping("/{id}/close")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun closeLoan(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val loan = loanService.closeLoan(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan closed", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun deleteLoan(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        loanService.deleteLoan(id, user.tenantId, user.id)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Loan deleted successfully", status = 200))
    }

    @PostMapping("/preview")
    @PreAuthorize("hasRole('OWNER')")
    fun previewLoan(
        @Valid @RequestBody request: LoanPreviewRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanPreviewResponse>> {
        val preview = loanPreviewService.calculate(user.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = preview, message = "Preview calculated successfully", status = 200))
    }

    @GetMapping("/{id}/statement")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoanStatement(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ByteArray> {
        val (bytes, filename) = loanService.generateStatement(id, user.tenantId)
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"$filename\"")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(bytes)
    }

    @GetMapping("/{id}/repayments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getRepaymentSchedule(
        @PathVariable id: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<RepaymentResponse>>> {
        val schedule = repaymentService.getSchedule(id, user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = schedule, message = "Success", status = 200))
    }
}
