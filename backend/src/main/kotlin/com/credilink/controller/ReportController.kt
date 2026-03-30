package com.credilink.controller

import com.credilink.dto.request.GenerateReportRequest
import com.credilink.dto.response.*
import com.credilink.enums.AuditAction
import com.credilink.enums.LoanStatus
import com.credilink.iam.AuthContext
import com.credilink.service.ReportDataService
import dev.mpofusindie.iam.security.RequiresPermission
import com.credilink.service.ReportService
import jakarta.validation.Valid
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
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
    @RequiresPermission(resource = "reports", action = "read")
    fun getReportTypes(): ResponseEntity<ApiResponse<ReportTypesResponse>> {
        val auth = AuthContext.current()
        val types = reportService.getReportTypes(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = types, message = "Success", status = 200))
    }

    @PostMapping("/generate")
    @RequiresPermission(resource = "reports", action = "export")
    fun generateReport(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?,
        @Valid @RequestBody request: GenerateReportRequest
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        val (bytes, contentType) = reportService.generateReport(auth.tenantId, request, auth.userId)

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

    @GetMapping("/lender-statement")
    @RequiresPermission(resource = "reports", action = "read")
    fun getLenderStatement(
        @RequestParam(required = false) lenderId: UUID?,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<List<LenderStatementResponse>>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(12)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getLenderStatement(auth.tenantId, lenderId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/portfolio-summary")
    @RequiresPermission(resource = "reports", action = "read")
    fun getPortfolioSummary(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<PortfolioSummaryResponse>> {
        val auth = AuthContext.current()
        val data = reportDataService.getPortfolioSummary(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/repayment-schedule")
    @RequiresPermission(resource = "reports", action = "read")
    fun getRepaymentScheduleReport(
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<RepaymentScheduleReportResponse>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now().plusMonths(3)
        val data = reportDataService.getRepaymentScheduleReport(auth.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/collections")
    @RequiresPermission(resource = "reports", action = "read")
    fun getCollectionsReport(
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<CollectionsReportResponse>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().withDayOfMonth(1)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getCollectionsReport(auth.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/overdue-aging")
    @RequiresPermission(resource = "reports", action = "read")
    fun getOverdueAgingReport(
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<OverdueAgingReportResponse>> {
        val auth = AuthContext.current()
        val data = reportDataService.getOverdueAgingReport(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/loan-book")
    @RequiresPermission(resource = "reports", action = "read")
    fun getLoanBookReport(
        @RequestParam(required = false) status: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<LoanBookReportResponse>> {
        val auth = AuthContext.current()
        val loanStatus = status?.let { LoanStatus.valueOf(it) }
        val data = reportDataService.getLoanBookReport(auth.tenantId, loanStatus)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/payment-history")
    @RequiresPermission(resource = "reports", action = "read")
    fun getPaymentHistoryReport(
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<PaymentHistoryReportResponse>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(3)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getPaymentHistoryReport(auth.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/task-performance")
    @RequiresPermission(resource = "reports", action = "read")
    fun getTaskPerformanceReport(
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<TaskPerformanceReportResponse>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(3)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getTaskPerformanceReport(auth.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/disbursements")
    @RequiresPermission(resource = "reports", action = "read")
    fun getDisbursementReport(
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<DisbursementReportResponse>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(12)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val data = reportDataService.getDisbursementReport(auth.tenantId, from, to)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }

    @GetMapping("/audit-trail")
    @RequiresPermission(resource = "reports", action = "read")
    fun getAuditTrailReport(
        @RequestParam(required = false) entityType: String?,
        @RequestParam(required = false) action: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<AuditTrailReportResponse>> {
        val auth = AuthContext.current()
        val auditAction = action?.let { AuditAction.valueOf(it) }
        val data = reportDataService.getAuditTrailReport(auth.tenantId, entityType, auditAction)
        return ResponseEntity.ok(ApiResponse(data = data, message = "Success", status = 200))
    }
}
