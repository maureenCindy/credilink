package com.credilink.controller

import com.credilink.dto.request.GenerateReportRequest
import com.credilink.dto.response.*
import com.credilink.enums.AuditAction
import com.credilink.enums.LoanStatus
import com.credilink.security.CustomUserDetails
import com.credilink.service.ReportDataService
import com.credilink.service.ReportService
import jakarta.validation.Valid
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import java.time.LocalDate
import java.util.UUID

@RestController
@RequestMapping("/api/v1/reports")
class ReportController(
    private val reportService: ReportService,
    private val reportDataService: ReportDataService
) {

    @GetMapping("/types")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getReportTypes(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<ReportTypesResponse>> {
        val types = reportService.getReportTypes(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = types, message = "Success", status = 200))
    }

    @PostMapping("/generate")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun generateReport(
        @Valid @RequestBody request: GenerateReportRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ByteArray> {
        val (bytes, contentType) = reportService.generateReport(user.tenantId, request, user.id)

        val extension = when (request.format.uppercase()) {
            "XLSX" -> "xlsx"
            "PDF" -> "pdf"
            else -> "csv"
        }
        val filename = "${request.type.lowercase()}_report.$extension"

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=$filename")
            .contentType(MediaType.parseMediaType(contentType))
            .body(bytes)
    }

    // ── Data endpoints for on-screen previews ──

    @GetMapping("/investor-statement")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getInvestorStatement(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) investorId: UUID?,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?
    ): ResponseEntity<ApiResponse<List<InvestorStatementResponse>>> {
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(12)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getInvestorStatement(user.tenantId, investorId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/portfolio-summary")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPortfolioSummary(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<PortfolioSummaryResponse>> {
        val data = reportDataService.getPortfolioSummary(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/repayment-schedule")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getRepaymentScheduleReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?
    ): ResponseEntity<ApiResponse<RepaymentScheduleReportResponse>> {
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now().plusMonths(3)
        val data = reportDataService.getRepaymentScheduleReport(user.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/collections")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getCollectionsReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?
    ): ResponseEntity<ApiResponse<CollectionsReportResponse>> {
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().withDayOfMonth(1)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getCollectionsReport(user.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/overdue-aging")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getOverdueAgingReport(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<OverdueAgingReportResponse>> {
        val data = reportDataService.getOverdueAgingReport(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/loan-book")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getLoanBookReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) status: String?
    ): ResponseEntity<ApiResponse<LoanBookReportResponse>> {
        val loanStatus = status?.let { LoanStatus.valueOf(it) }
        val data = reportDataService.getLoanBookReport(user.tenantId, loanStatus)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/payment-history")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getPaymentHistoryReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?
    ): ResponseEntity<ApiResponse<PaymentHistoryReportResponse>> {
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(3)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getPaymentHistoryReport(user.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/task-performance")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getTaskPerformanceReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?
    ): ResponseEntity<ApiResponse<TaskPerformanceReportResponse>> {
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(3)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getTaskPerformanceReport(user.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/disbursements")
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getDisbursementReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?
    ): ResponseEntity<ApiResponse<DisbursementReportResponse>> {
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(12)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getDisbursementReport(user.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/audit-trail")
    @PreAuthorize("hasRole('OWNER')")
    fun getAuditTrailReport(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) entityType: String?,
        @RequestParam(required = false) action: String?
    ): ResponseEntity<ApiResponse<AuditTrailReportResponse>> {
        val auditAction = action?.let { AuditAction.valueOf(it) }
        val data = reportDataService.getAuditTrailReport(user.tenantId, entityType, auditAction)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }
}
