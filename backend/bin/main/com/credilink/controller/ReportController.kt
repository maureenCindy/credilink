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
    private val reportDataService: ReportDataService,
    private val exportConfigService: com.credilink.service.ExportConfigService,
    private val asyncReportService: com.credilink.service.AsyncReportService,
    private val reportJobRepository: com.credilink.repository.ReportJobRepository,
    private val fileStorageService: com.credilink.service.FileStorageService,
    private val userRepository: com.credilink.repository.UserRepository,
    private val portfolioRepository: com.credilink.repository.PortfolioRepository,
    private val loanRepository: com.credilink.repository.LoanRepository,
    private val financialProfileHistoryRepository: com.credilink.repository.FinancialProfileHistoryRepository,
    private val portfolioBudgetHistoryRepository: com.credilink.repository.PortfolioBudgetHistoryRepository,
) {

    @GetMapping("/types")
    @RequiresPermission(resource = "reports", action = "read")
    fun getReportTypes(): ResponseEntity<ApiResponse<ReportTypesResponse>> {
        val auth = AuthContext.current()
        val types = reportService.getReportTypes(auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = types, message = "Success", status = 200))
    }

    @GetMapping("/fields/{reportType}")
    @RequiresPermission(resource = "reports", action = "read")
    fun getReportFields(
        @PathVariable reportType: String,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<List<String>>> {
        val auth = AuthContext.current()
        val fields = exportConfigService.getExportableFields(portfolioId, auth.tenantId, reportType)
        return ResponseEntity.ok(ApiResponse(data = fields, message = "Success", status = 200))
    }

    // ── Admin export config endpoints ──

    @GetMapping("/export-config")
    @RequiresPermission(resource = "settings", action = "read")
    fun getAllExportConfigs(
        @RequestHeader("X-Portfolio-Id") portfolioId: UUID
    ): ResponseEntity<ApiResponse<List<com.credilink.service.ExportConfigResponse>>> {
        val auth = AuthContext.current()
        val configs = exportConfigService.getAllConfigs(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = configs, message = "Success", status = 200))
    }

    @GetMapping("/export-config/{reportType}")
    @RequiresPermission(resource = "settings", action = "read")
    fun getExportConfig(
        @RequestHeader("X-Portfolio-Id") portfolioId: UUID,
        @PathVariable reportType: String
    ): ResponseEntity<ApiResponse<com.credilink.service.ExportConfigResponse>> {
        val auth = AuthContext.current()
        val config = exportConfigService.getConfig(portfolioId, auth.tenantId, reportType)
        return ResponseEntity.ok(ApiResponse(data = config, message = "Success", status = 200))
    }

    @PatchMapping("/export-config/{reportType}")
    @RequiresPermission(resource = "settings", action = "update")
    fun updateExportConfig(
        @RequestHeader("X-Portfolio-Id") portfolioId: UUID,
        @PathVariable reportType: String,
        @RequestBody request: com.credilink.service.UpdateExportConfigRequest
    ): ResponseEntity<ApiResponse<com.credilink.service.ExportConfigResponse>> {
        val auth = AuthContext.current()
        val config = exportConfigService.updateConfig(portfolioId, auth.tenantId, reportType, request, auth.userId)
        return ResponseEntity.ok(ApiResponse(data = config, message = "Export config updated", status = 200))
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

    // ── Async report generation ──

    @PostMapping("/generate-async")
    @RequiresPermission(resource = "reports", action = "export")
    fun generateReportAsync(
        @Valid @RequestBody request: GenerateReportRequest
    ): ResponseEntity<ApiResponse<ReportJobResponse>> {
        val auth = AuthContext.current()
        val job = asyncReportService.queueReport(auth.tenantId, request, auth.userId)
        // Fire async processing after transaction commits
        asyncReportService.processReport(job.id!!, auth.tenantId, auth.userId)
        return ResponseEntity.ok(ApiResponse(
            data = job.toResponse(),
            message = "Report queued for generation",
            status = 200
        ))
    }

    @GetMapping("/jobs")
    @RequiresPermission(resource = "reports", action = "read")
    fun getReportJobs(
        @org.springframework.data.web.PageableDefault(size = 20) pageable: org.springframework.data.domain.Pageable
    ): ResponseEntity<ApiResponse<List<ReportJobResponse>>> {
        val auth = AuthContext.current()
        val page = reportJobRepository.findByTenantIdOrderByQueuedAtDesc(auth.tenantId, pageable)
        return ResponseEntity.ok(ApiResponse(
            data = page.content.map { it.toResponse() },
            message = "Success", status = 200,
            pagination = PaginationInfo(
                page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast
            )
        ))
    }

    @GetMapping("/jobs/{id}")
    @RequiresPermission(resource = "reports", action = "read")
    fun getReportJob(@PathVariable id: java.util.UUID): ResponseEntity<ApiResponse<ReportJobResponse>> {
        val auth = AuthContext.current()
        val job = reportJobRepository.findByIdAndTenantId(id, auth.tenantId)
            ?: throw com.credilink.exception.ResourceNotFoundException("Report job not found")
        return ResponseEntity.ok(ApiResponse(data = job.toResponse(), message = "Success", status = 200))
    }

    @GetMapping("/jobs/{id}/download")
    @RequiresPermission(resource = "reports", action = "export")
    fun downloadReportJob(@PathVariable id: java.util.UUID): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        val job = reportJobRepository.findByIdAndTenantId(id, auth.tenantId)
            ?: throw com.credilink.exception.ResourceNotFoundException("Report job not found")
        if (job.status != "COMPLETED" || job.fileKey == null) {
            throw com.credilink.exception.BadRequestException("Report is not ready for download")
        }
        val bytes = fileStorageService.loadBytes(job.fileKey!!)
        val contentType = when (job.format) {
            "XLSX" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            else -> "text/csv"
        }
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=${job.fileName}")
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

    @GetMapping("/affordability")
    @RequiresPermission(resource = "reports", action = "read")
    fun getAffordabilityReport(
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @RequestHeader("X-Portfolio-Id", required = false) portfolioId: UUID?
    ): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val auth = AuthContext.current()
        val from = dateFrom?.let { LocalDate.parse(it) } ?: LocalDate.now().minusMonths(6)
        val to = dateTo?.let { LocalDate.parse(it) } ?: LocalDate.now()
        val pid = portfolioId ?: throw com.credilink.exception.BadRequestException("Portfolio ID is required for affordability report")

        val user = userRepository.findById(auth.userId).orElseThrow()
        val portfolio = portfolioRepository.findByIdAndTenantId(pid, auth.tenantId)
            ?: throw com.credilink.exception.ResourceNotFoundException("Portfolio not found")

        val fromInstant = from.atStartOfDay(java.time.ZoneOffset.UTC).toInstant()
        val toInstant = to.atTime(23, 59, 59).atZone(java.time.ZoneOffset.UTC).toInstant()

        // Get profile snapshots at start and end of period
        val startProfile = financialProfileHistoryRepository.findEffectiveAt(auth.userId, fromInstant)
        val endProfile = financialProfileHistoryRepository.findEffectiveAt(auth.userId, toInstant)

        // Get all profile changes within the period
        val allProfileChanges = financialProfileHistoryRepository.findByUserIdOrderByEffectiveFromDesc(auth.userId)
            .filter { it.effectiveFrom in fromInstant..toInstant }
            .sortedBy { it.effectiveFrom }

        // Get budget changes within the period
        val allBudgetChanges = portfolioBudgetHistoryRepository.findByPortfolioIdOrderByEffectiveFromDesc(pid)
            .filter { it.effectiveFrom in fromInstant..toInstant }
            .sortedBy { it.effectiveFrom }

        // Current values (for end-of-period if no history)
        val currentIncome = user.monthlyIncome?.toPlainString()
        val currentExpenses = user.monthlyExpenses?.toPlainString()
        val currentRatio = user.safeInstallmentRatio?.toPlainString()
        val currentIncomeAlloc = portfolio.incomeAllocationRatio.toPlainString()

        // Build start snapshot
        val startSnapshot = if (startProfile != null) mapOf(
            "monthlyIncome" to startProfile.monthlyIncome?.toPlainString(),
            "monthlyExpenses" to startProfile.monthlyExpenses?.toPlainString(),
            "safeInstallmentRatio" to startProfile.safeInstallmentRatio?.toPlainString(),
            "incomeCurrency" to startProfile.incomeCurrency,
            "date" to from.toString(),
        ) else null

        // Build end snapshot
        val endSnapshot = mapOf(
            "monthlyIncome" to (endProfile?.monthlyIncome?.toPlainString() ?: currentIncome),
            "monthlyExpenses" to (endProfile?.monthlyExpenses?.toPlainString() ?: currentExpenses),
            "safeInstallmentRatio" to (endProfile?.safeInstallmentRatio?.toPlainString() ?: currentRatio),
            "incomeCurrency" to (endProfile?.incomeCurrency ?: user.incomeCurrency),
            "date" to to.toString(),
        )

        // Calculate DTI at start and end
        val startIncome = startProfile?.monthlyIncome?.toDouble() ?: 0.0
        val startExpenses = startProfile?.monthlyExpenses?.toDouble() ?: 0.0
        val endIncome = endProfile?.monthlyIncome?.toDouble() ?: user.monthlyIncome?.toDouble() ?: 0.0
        val endExpenses = endProfile?.monthlyExpenses?.toDouble() ?: user.monthlyExpenses?.toDouble() ?: 0.0

        // Sum active loan repayments for this portfolio
        val existingRepayments = try {
            loanRepository.findByTenantIdAndStatusNotWithLender(auth.tenantId, com.credilink.enums.LoanStatus.CLOSED)
                .filter { it.status == com.credilink.enums.LoanStatus.ACTIVE && it.portfolio?.id == pid }
                .mapNotNull { it.monthlyRepayment?.toDouble() }
                .sum()
        } catch (_: Exception) { 0.0 }

        val startAllocIncome = startIncome * (portfolio.incomeAllocationRatio.toDouble())
        val endAllocIncome = endIncome * (portfolio.incomeAllocationRatio.toDouble())
        val startDti = if (startAllocIncome > 0) (existingRepayments / startAllocIncome) * 100 else 0.0
        val endDti = if (endAllocIncome > 0) (existingRepayments / endAllocIncome) * 100 else 0.0

        // Build timeline of changes
        val timeline = mutableListOf<Map<String, Any?>>()
        allProfileChanges.forEach { change ->
            timeline.add(mapOf(
                "type" to "financial_profile",
                "date" to change.effectiveFrom.toString(),
                "monthlyIncome" to change.monthlyIncome?.toPlainString(),
                "monthlyExpenses" to change.monthlyExpenses?.toPlainString(),
                "safeInstallmentRatio" to change.safeInstallmentRatio?.toPlainString(),
            ))
        }
        allBudgetChanges.forEach { change ->
            timeline.add(mapOf(
                "type" to "budget_allocation",
                "date" to change.effectiveFrom.toString(),
                "incomeAllocationRatio" to change.incomeAllocationRatio?.toPlainString(),
                "expenseAllocationRatio" to change.expenseAllocationRatio?.toPlainString(),
                "benchmarkRate" to change.benchmarkRate?.toPlainString(),
            ))
        }
        timeline.sortBy { it["date"] as String }

        return ResponseEntity.ok(ApiResponse(data = mapOf(
            "dateFrom" to from.toString(),
            "dateTo" to to.toString(),
            "portfolioCurrency" to portfolio.defaultCurrency,
            "startSnapshot" to startSnapshot,
            "endSnapshot" to endSnapshot,
            "startDti" to String.format("%.1f", startDti),
            "endDti" to String.format("%.1f", endDti),
            "existingMonthlyRepayments" to String.format("%.2f", existingRepayments),
            "changeCount" to timeline.size,
            "timeline" to timeline,
            "hasHistory" to (startSnapshot != null || timeline.isNotEmpty()),
        ), message = "Success", status = 200))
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
