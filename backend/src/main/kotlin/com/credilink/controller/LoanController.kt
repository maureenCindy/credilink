package com.credilink.controller

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.request.LoanPreviewRequest
import com.credilink.dto.response.*
import com.credilink.iam.AuthContext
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
import org.springframework.security.access.prepost.PreAuthorize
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
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoans(
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LoanStatus?,
        @PageableDefault(size = 20) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<LoanResponse>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "View List")
        val (loans, pagination) = loanService.getLoans(auth.tenantId, search, status, pageable, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = loans, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/status-counts")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getStatusCounts(): ResponseEntity<ApiResponse<Map<String, Long>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "View List")
        val counts = loanService.getStatusCounts(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = counts, message = "Success", status = 200))
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "View Detail")
        val loan = loanService.getLoan(id, auth.tenantId, shaperFor(auth))
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Success", status = 200))
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun createLoan(
        @Valid @RequestBody request: CreateLoanRequest
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Create")
        val loan = loanService.createLoan(auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = loan, message = "Loan agreement created", status = 201))
    }

    @PatchMapping("/{id}/activate")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun activateLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Change Status")
        val loan = loanService.activateLoan(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan activated and repayment schedule generated", status = 200))
    }

    @PatchMapping("/{id}/confirm-agreement")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun confirmAgreement(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Change Status")
        val loan = loanService.confirmAgreement(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Agreement confirmed and loan activated", status = 200))
    }

    @PatchMapping("/{id}/notes")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun updateNotes(
        @PathVariable id: UUID,
        @RequestBody body: Map<String, String?>
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Edit")
        val loan = loanService.updateNotes(id, auth.tenantId, body["notes"], auth.userId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Notes updated", status = 200))
    }

    @PatchMapping("/{id}/close")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun closeLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Change Status")
        val loan = loanService.closeLoan(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan closed", status = 200))
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun deleteLoan(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Edit")
        loanService.deleteLoan(id, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = null, message = "Loan deleted successfully", status = 200))
    }

    @PostMapping("/preview")
    @PreAuthorize("hasRole('OWNER')")
    fun previewLoan(
        @Valid @RequestBody request: LoanPreviewRequest
    ): ResponseEntity<ApiResponse<LoanPreviewResponse>> {
        val auth = AuthContext.current()
        val preview = loanPreviewService.calculate(auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = preview, message = "Preview calculated successfully", status = 200))
    }

    @GetMapping("/{id}/statement")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoanStatement(
        @PathVariable id: UUID
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "loans", "Export")
        val (bytes, filename) = loanService.generateStatement(id, auth.tenantId)
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"$filename\"")
            .contentType(MediaType.parseMediaType("text/csv"))
            .body(bytes)
    }

    @GetMapping("/{id}/repayments")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getRepaymentSchedule(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<RepaymentResponse>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth, "repayments", "View Schedule")
        val schedule = repaymentService.getSchedule(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = schedule, message = "Success", status = 200))
    }
}
