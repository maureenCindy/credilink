package com.credilink.controller

import com.credilink.dto.request.CreateLoanRequest
import com.credilink.dto.request.LoanPreviewRequest
import com.credilink.dto.response.*
import com.credilink.entity.LoanStatusHistory
import com.credilink.exception.ForbiddenException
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
    private val staffPermissionService: StaffPermissionService,
    private val paymentService: com.credilink.service.PaymentService,
) {
    private fun shaperFor(auth: AuthContext) =
        staffPermissionService.getResponseShaper(auth.userId, auth.tenantId, auth.role)

    @GetMapping
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoans(
        @RequestParam(required = false) search: String?,
        @RequestParam(required = false) status: LoanStatus?,
        /** "SIMPLE" or "COMPOUND" — translated to legacy enum values by LoanSearchSpecification. */
        @RequestParam(required = false) interestMethod: String?,
        @RequestParam(required = false) paymentFrequency: String?,
        @RequestParam(required = false) lenderId: UUID?,
        @RequestParam(required = false) currency: String?,
        @RequestParam(required = false) minPrincipal: java.math.BigDecimal?,
        @RequestParam(required = false) maxPrincipal: java.math.BigDecimal?,
        @RequestParam(required = false) maturingWithinDays: Int?,
        @PageableDefault(size = 20) pageable: Pageable,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<List<LoanResponse>>> {
        val auth = AuthContext.current()
        val (loans, pagination) = loanService.getLoans(
            tenantId = auth.tenantId,
            search = search,
            status = status,
            pageable = pageable,
            masker = shaperFor(auth),
            portfolioId = portfolioId,
            interestMethod = interestMethod,
            paymentFrequency = paymentFrequency,
            lenderId = lenderId,
            currency = currency,
            minPrincipal = minPrincipal,
            maxPrincipal = maxPrincipal,
            maturingWithinDays = maturingWithinDays,
        )
        return ResponseEntity.ok(ApiResponse(data = loans, message = "Success", status = 200, pagination = pagination))
    }

    @GetMapping("/status-counts")
    @RequiresPermission(resource = "loans", action = "read")
    fun getStatusCounts(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<Map<String, Long>>> {
        val auth = AuthContext.current()
        val counts = loanService.getStatusCounts(auth.tenantId, portfolioId)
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
        @Valid @RequestBody request: CreateLoanRequest,
        @RequestHeader("X-Portfolio-Id") portfolioId: java.util.UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.createLoan(auth.tenantId, request, auth.userId, portfolioId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = loan, message = "Loan agreement created", status = 201))
    }

    @PatchMapping("/{id}/activate")
    @RequiresPermission(resource = "loans", action = "activate")
    fun activateLoan(
        @PathVariable id: UUID,
        @Valid @RequestBody(required = false) request: com.credilink.dto.request.ActivateLoanRequest?
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.activateLoan(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan activated", status = 200))
    }

    @PatchMapping("/{id}")
    @RequiresPermission(resource = "loans", action = "update")
    fun updateDraftLoan(
        @PathVariable id: UUID,
        @Valid @RequestBody request: com.credilink.dto.request.UpdateDraftLoanRequest
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.updateDraftLoan(id, auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Draft updated", status = 200))
    }

    @PatchMapping("/{id}/confirm-agreement")
    @RequiresPermission(resource = "loans", action = "activate")
    fun confirmAgreement(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.confirmAgreement(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Agreement confirmed", status = 200))
    }

    @PatchMapping("/{id}/prepare-agreement")
    @RequiresPermission(resource = "loans", action = "update")
    fun prepareAgreement(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val loan = loanService.prepareAgreement(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Agreement prepared", status = 200))
    }

    @PatchMapping("/{id}/close")
    @RequiresPermission(resource = "loans", action = "close")
    fun closeLoan(
        @PathVariable id: UUID,
        @RequestBody(required = false) body: Map<String, String?>?
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val reason = body?.get("reason")?.let { com.credilink.enums.ClosureReason.valueOf(it) } ?: com.credilink.enums.ClosureReason.FULLY_REPAID
        val note = body?.get("note")
        // Refinance linkage is opt-in and only meaningful when reason=REFINANCED. Anything else
        // is silently ignored by the service.
        val refinancedByLoanId = body?.get("refinancedByLoanId")?.takeIf { it.isNotBlank() }?.let { UUID.fromString(it) }
        val loan = loanService.closeLoan(id, auth.tenantId, auth.userId, reason, note, refinancedByLoanId)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan closed", status = 200))
    }

    @PatchMapping("/{id}/reopen")
    @RequiresPermission(resource = "loans", action = "close")
    fun reopenLoan(
        @PathVariable id: UUID,
        @RequestBody(required = false) body: Map<String, String?>?
    ): ResponseEntity<ApiResponse<LoanResponse>> {
        val auth = AuthContext.current()
        val note = body?.get("note")
        val loan = loanService.reopenLoan(id, auth.tenantId, auth.userId, note)
        return ResponseEntity.ok(ApiResponse(data = loan, message = "Loan re-opened", status = 200))
    }

    @GetMapping("/{id}/status-history")
    @RequiresPermission(resource = "loans", action = "read")
    fun getStatusHistory(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<LoanStatusHistory>>> {
        val auth = AuthContext.current()
        val history = loanService.getLoanStatusHistory(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = history, message = "Success", status = 200))
    }

    @PostMapping("/{id}/repayments")
    @RequiresPermission(resource = "payments", action = "create")
    fun recordRepayment(
        @PathVariable id: UUID,
        @Valid @RequestBody request: com.credilink.dto.request.RecordRepaymentRequest,
    ): ResponseEntity<ApiResponse<com.credilink.dto.response.PaymentResponse>> {
        val auth = AuthContext.current()
        val payment = paymentService.recordRepayment(id, auth.tenantId, request, auth.userId)
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse(data = payment, message = "Repayment recorded", status = 201))
    }

    @GetMapping("/{id}/exposure")
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoanExposure(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<com.credilink.dto.response.LoanExposureResponse>> {
        val auth = AuthContext.current()
        val exposure = loanService.getLoanExposure(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = exposure, message = "Success", status = 200))
    }

    @GetMapping("/{id}/activity")
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoanActivity(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<com.credilink.dto.response.LoanActivityEvent>>> {
        val auth = AuthContext.current()
        val events = loanService.getLoanActivity(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = events, message = "Success", status = 200))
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
    @RequiresPermission(resource = "loans", action = "read")
    fun previewLoan(
        @Valid @RequestBody request: LoanPreviewRequest
    ): ResponseEntity<ApiResponse<LoanPreviewResponse>> {
        val auth = AuthContext.current()
        val preview = loanPreviewService.calculate(auth.tenantId, request)
        return ResponseEntity.ok(ApiResponse(data = preview, message = "Preview calculated successfully", status = 200))
    }

    @GetMapping("/{id}/statement")
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoanStatement(
        @PathVariable id: UUID,
        @RequestParam(defaultValue = "pdf") format: String,
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        // Statement is a privileged document — it bundles loan terms, lender contact, and the
        // full payment ledger at full fidelity. The download gate must match that fidelity end
        // to end, including field tier (not just entity access). Without the field-tier checks,
        // a role with `lenders` enabled but `lenders.phone` hidden could pull a PDF containing
        // the phone — defeating the per-field gates the rest of the app honors.
        //   1. Full field-tier on `loans`,
        //   2. Access to `lenders` AND full field-tier on `lenders`,
        //   3. Access to `payments` AND full field-tier on `payments`.
        // Failing any one returns 403; the frontend mirrors with the button hidden.
        val shaper = shaperFor(auth)
        if (!shaper.canSee("loans", "full")) {
            throw ForbiddenException("Statement requires full access to loans")
        }
        if (!staffPermissionService.hasAccess(auth.userId, auth.tenantId, auth.role, "lenders", "View List")
            || !shaper.canSee("lenders", "full")) {
            throw ForbiddenException("Statement requires full access to lenders")
        }
        if (!staffPermissionService.hasAccess(auth.userId, auth.tenantId, auth.role, "payments", "View")
            || !shaper.canSee("payments", "full")) {
            throw ForbiddenException("Statement requires full access to payments")
        }

        val (bytes, filename) = loanService.generateStatement(id, auth.tenantId, format)
        // Default is PDF (the document format users share with lenders/regulators); CSV is the
        // raw-data format for reconciliation. Content-Type is selected from the format so the
        // browser knows how to handle the response inline (open vs save dialog).
        val mediaType = if (format.equals("csv", ignoreCase = true)) "text/csv" else "application/pdf"
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"$filename\"")
            .contentType(MediaType.parseMediaType(mediaType))
            .body(bytes)
    }

    @GetMapping("/{id}/repayments")
    @RequiresPermission(resource = "loans", action = "read")
    fun getRepaymentSchedule(
        @PathVariable id: UUID
    ): ResponseEntity<ApiResponse<List<RepaymentResponse>>> {
        val auth = AuthContext.current()
        val schedule = repaymentService.getSchedule(id, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = schedule, message = "Success", status = 200))
    }
}
