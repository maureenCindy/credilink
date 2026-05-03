package com.credilink.service

import com.credilink.dto.request.GenerateReportRequest
import com.credilink.dto.response.ReportTypeInfo
import com.credilink.dto.response.ReportTypesResponse
import com.credilink.enums.AuditAction
import com.credilink.enums.LoanStatus
import com.credilink.enums.PaymentStatus
import com.credilink.enums.RepaymentStatus
import com.credilink.exception.PlanLimitExceededException
import com.credilink.repository.*
import com.opencsv.CSVWriter
import org.apache.poi.ss.usermodel.FillPatternType
import org.apache.poi.ss.usermodel.IndexedColors
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.springframework.stereotype.Service
import java.io.ByteArrayOutputStream
import java.io.OutputStreamWriter
import java.time.LocalDate
import java.util.UUID

@Service
class ReportService(
    private val loanRepository: LoanRepository,
    private val lenderRepository: LenderRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val tenantRepository: TenantRepository,
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val auditService: AuditService,
    private val reportDataService: ReportDataService
) {

    companion object {
        val REPORT_TYPES = listOf(
            ReportTypeInfo("LENDER_STATEMENT", "Lender Statement", "Per-lender loan and repayment breakdown"),
            ReportTypeInfo("PORTFOLIO_SUMMARY", "Portfolio Summary", "Active loans grouped by lender with exposure and on-time rates"),
            ReportTypeInfo("REPAYMENT_SCHEDULE", "Repayment Schedule", "Upcoming repayments across all loans for a date range"),
            ReportTypeInfo("COLLECTIONS", "Collections Report", "Expected vs actual collections with shortfall analysis"),
            ReportTypeInfo("OVERDUE_AGING", "Overdue/Aging Report", "Overdue repayments bucketed by days overdue"),
            ReportTypeInfo("LOAN_BOOK", "Loan Book", "Full loan portfolio snapshot with status breakdown"),
            ReportTypeInfo("PAYMENT_HISTORY", "Payment History", "All recorded payments with method and status"),
            ReportTypeInfo("TASK_PERFORMANCE", "Task Performance", "Task completion rates and resolution times"),
            ReportTypeInfo("DISBURSEMENTS", "Disbursement Report", "Loan activations with amounts and dates"),
            ReportTypeInfo("AUDIT_TRAIL", "Audit Trail", "System activity log for compliance"),
        )

        /** Available columns per report type — must match the headers in each generate* method */
        val REPORT_FIELDS: Map<String, List<String>> = mapOf(
            "LOAN_PORTFOLIO" to listOf("Loan Code", "Lender", "Status", "Currency", "Principal", "Interest Rate", "Interest Model", "Disbursement Date", "Maturity Date", "Repayment Periods"),
            "LENDER_STATEMENT" to listOf("Lender", "Code", "Loan Code", "Currency", "Principal", "Interest Rate", "Status", "Period", "Due Date", "Expected", "Paid", "Payment Date"),
            "PORTFOLIO_SUMMARY" to listOf("Lender", "Code", "Active Loans", "Total Exposure", "Exposure %", "Total Repaid", "Outstanding", "On-Time %"),
            "REPAYMENT_SCHEDULE" to listOf("Loan Code", "Lender", "Currency", "Period", "Due Date", "Expected Amount", "Status"),
            "COLLECTIONS" to listOf("Loan Code", "Lender", "Currency", "Period", "Due Date", "Expected", "Collected", "Shortfall", "Status"),
            "OVERDUE_AGING" to listOf("Loan Code", "Lender", "Currency", "Period", "Due Date", "Expected", "Days Overdue", "Aging Bucket", "Status"),
            "LOAN_BOOK" to listOf("Loan Code", "Lender", "Status", "Currency", "Principal", "Interest Rate", "Monthly Repayment", "Repaid", "Outstanding", "Disbursement", "Maturity", "Periods", "Completed", "Remaining", "Next Due", "Next Amount"),
            "PAYMENT_HISTORY" to listOf("Loan Code", "Period", "Amount", "Currency", "Method", "Reference", "Payment Date", "Status", "Recorded By"),
            "DISBURSEMENTS" to listOf("Loan Code", "Lender", "Currency", "Principal", "Interest Rate", "Model", "Disbursement Date", "Maturity Date", "Periods", "Status"),
            "TASK_PERFORMANCE" to listOf("Title", "Category", "Assigned To", "Status", "Priority", "Due Date", "Days to Complete"),
            "AUDIT_TRAIL" to listOf("Timestamp", "User", "Action", "Entity Type", "Description"),
        )
    }

    fun getAvailableFields(@Suppress("UNUSED_PARAMETER") tenantId: UUID, reportType: String): List<String> {
        return REPORT_FIELDS[reportType] ?: throw IllegalArgumentException("Unknown report type: $reportType")
    }

    fun getReportTypes(tenantId: UUID): ReportTypesResponse {
        val formats = getAllowedFormats(tenantId)
        return ReportTypesResponse(
            reportTypes = REPORT_TYPES,
            allowedFormats = formats
        )
    }

    fun generateReport(tenantId: UUID, request: GenerateReportRequest, userId: UUID): Pair<ByteArray, String> {
        val allowedFormats = getAllowedFormats(tenantId)
        val format = request.format.uppercase()
        if (format !in allowedFormats) {
            throw PlanLimitExceededException("$format export is not available on your plan. Upgrade to access this format.")
        }

        val dateFrom = request.dateFrom?.let { LocalDate.parse(it) }
        val dateTo = request.dateTo?.let { LocalDate.parse(it) }

        val (data, headers) = when (request.type) {
            // Legacy types (kept for backward compat)
            "LOAN_PORTFOLIO" -> generateLoanPortfolio(tenantId)
            "REPAYMENT_SUMMARY" -> generateRepaymentSummary(tenantId)
            "LENDER_SUMMARY" -> generateLenderSummary(tenantId)
            // New types
            "LENDER_STATEMENT" -> generateLenderStatementExport(tenantId, dateFrom, dateTo)
            "PORTFOLIO_SUMMARY" -> generatePortfolioSummaryExport(tenantId)
            "REPAYMENT_SCHEDULE" -> generateRepaymentScheduleExport(tenantId, dateFrom, dateTo)
            "COLLECTIONS" -> generateCollectionsExport(tenantId, dateFrom, dateTo)
            "OVERDUE_AGING" -> generateOverdueAgingExport(tenantId)
            "LOAN_BOOK" -> generateLoanBookExport(tenantId)
            "PAYMENT_HISTORY" -> generatePaymentHistoryExport(tenantId, dateFrom, dateTo)
            "TASK_PERFORMANCE" -> generateTaskPerformanceExport(tenantId, dateFrom, dateTo)
            "DISBURSEMENTS" -> generateDisbursementsExport(tenantId, dateFrom, dateTo)
            "AUDIT_TRAIL" -> generateAuditTrailExport(tenantId)
            else -> throw IllegalArgumentException("Unknown report type: ${request.type}")
        }

        // Filter columns by selected fields (if specified)
        val (filteredHeaders, filteredData) = if (!request.fields.isNullOrEmpty()) {
            val selectedIndices = headers.mapIndexedNotNull { idx, h -> if (request.fields.contains(h)) idx else null }
            val fHeaders = selectedIndices.map { headers[it] }.toTypedArray()
            val fData = data.map { row -> selectedIndices.map { row.getOrElse(it) { "" } }.toTypedArray() }
            Pair(fHeaders, fData)
        } else {
            Pair(headers, data)
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.EXPORT,
            entityType = "Report",
            description = "Generated ${request.type} report in $format format (${filteredData.size} rows, ${filteredHeaders.size} columns)"
        )

        return when (format) {
            "CSV" -> Pair(generateCsv(filteredHeaders, filteredData), "text/csv")
            "XLSX" -> Pair(generateXlsx(filteredHeaders, filteredData, request.type), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            else -> throw IllegalArgumentException("Unsupported format: $format")
        }
    }

    private fun generateLoanPortfolio(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Loan Code", "Lender", "Status", "Currency", "Principal", "Interest Rate", "Interest Model", "Disbursement Date", "Maturity Date", "Repayment Periods")
        val loans = loanRepository.findByTenantId(tenantId, org.springframework.data.domain.Pageable.unpaged()).content
        val data = loans.map { loan ->
            val lenderName = loan.lender?.let { "${it.firstName} ${it.surname}" } ?: "—"
            arrayOf(
                loan.loanCode ?: "", lenderName, loan.status.name, loan.currency ?: "",
                loan.principalAmount?.toPlainString() ?: "0", loan.interestRate?.toPlainString() ?: "0",
                loan.interestModel?.name ?: "", loan.disbursementDate?.toString() ?: "",
                loan.maturityDate?.toString() ?: "", loan.repaymentPeriods?.toString() ?: ""
            )
        }
        return Pair(data, headers)
    }

    private fun generateRepaymentSummary(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Loan Code", "Period", "Due Date", "Expected Amount", "Status")
        val schedules = repaymentScheduleRepository.findByTenantId(tenantId)
        val data = schedules.map { s ->
            val loanCode = s.loan?.loanCode ?: "—"
            arrayOf(
                loanCode, s.periodNumber?.toString() ?: "", s.dueDate?.toString() ?: "",
                s.expectedAmount?.toPlainString() ?: "0",
                s.status.name
            )
        }
        return Pair(data, headers)
    }

    private fun generatePaymentHistory(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Payment Date", "Loan", "Amount", "Currency", "Method", "Reference", "Status", "Recorded At")
        val payments = paymentRepository.findByTenantId(tenantId, org.springframework.data.domain.Pageable.unpaged()).content
        val data = payments.map { p ->
            val loan = p.loanId?.let { loanRepository.findById(it).orElse(null) }
            arrayOf(
                p.paymentDate?.toString() ?: "", loan?.loanCode ?: "—",
                p.amount?.toPlainString() ?: "0", p.currency ?: "",
                p.paymentMethod?.name?.replace("_", " ") ?: "", p.paymentReference ?: "",
                p.status.name.replace("_", " "), p.createdAt?.toString() ?: ""
            )
        }
        return Pair(data, headers)
    }

    private fun generateLenderSummary(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Lender Code", "Name", "Email", "Phone", "Status", "Active Loans")
        val lenders = lenderRepository.findByTenantId(tenantId)
        val data = lenders.map { inv ->
            val loanCount = loanRepository.findByLenderIdAndTenantId(inv.id!!, tenantId)
                .count { it.status != LoanStatus.CLOSED }
            arrayOf(
                inv.lenderCode ?: "", "${inv.firstName} ${inv.surname}",
                inv.email ?: "", inv.phone ?: "",
                inv.status.name, loanCount.toString()
            )
        }
        return Pair(data, headers)
    }

    // ── New export generators using ReportDataService ──

    private fun generateLenderStatementExport(tenantId: UUID, dateFrom: LocalDate?, dateTo: LocalDate?): Pair<List<Array<String>>, Array<String>> {
        val from = dateFrom ?: LocalDate.now().minusMonths(12)
        val to = dateTo ?: LocalDate.now()
        val statements = reportDataService.getLenderStatement(tenantId, null, from, to)
        val headers = arrayOf("Lender", "Loan Code", "Status", "Currency", "Principal", "Interest Rate", "Disbursement Date", "Maturity Date", "Total Repaid", "Outstanding", "Next Due Date", "Next Due Amount")
        val data = statements.flatMap { stmt ->
            stmt.loans.map { l ->
                arrayOf(stmt.lenderName, l.loanCode, l.status, l.currency, l.principal.toPlainString(), l.interestRate.toPlainString(), l.disbursementDate ?: "", l.maturityDate ?: "", l.totalRepaid.toPlainString(), l.outstanding.toPlainString(), l.nextDueDate ?: "", l.nextDueAmount?.toPlainString() ?: "")
            }
        }
        return Pair(data, headers)
    }

    private fun generatePortfolioSummaryExport(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val report = reportDataService.getPortfolioSummary(tenantId)
        val headers = arrayOf("Lender", "Lender Code", "Active Loans", "Total Exposure", "Exposure %", "Total Repaid", "Outstanding", "On-Time Rate %")
        val data = report.lenders.map { r ->
            arrayOf(r.lenderName, r.lenderCode, r.activeLoans.toString(), r.totalExposure.toPlainString(), r.exposurePercent.toString(), r.totalRepaid.toPlainString(), r.outstanding.toPlainString(), r.onTimeRate.toString())
        }
        return Pair(data, headers)
    }

    private fun generateRepaymentScheduleExport(tenantId: UUID, dateFrom: LocalDate?, dateTo: LocalDate?): Pair<List<Array<String>>, Array<String>> {
        val from = dateFrom ?: LocalDate.now()
        val to = dateTo ?: LocalDate.now().plusMonths(3)
        val report = reportDataService.getRepaymentScheduleReport(tenantId, from, to)
        val headers = arrayOf("Loan Code", "Lender", "Period", "Due Date", "Currency", "Expected Amount", "Actual Paid", "Outstanding", "Status")
        val data = report.entries.map { r ->
            arrayOf(r.loanCode, r.lenderName, r.periodNumber.toString(), r.dueDate, r.currency, r.expectedAmount.toPlainString(), r.actualPaid.toPlainString(), r.outstanding.toPlainString(), r.status)
        }
        return Pair(data, headers)
    }

    private fun generateCollectionsExport(tenantId: UUID, dateFrom: LocalDate?, dateTo: LocalDate?): Pair<List<Array<String>>, Array<String>> {
        val from = dateFrom ?: LocalDate.now().withDayOfMonth(1)
        val to = dateTo ?: LocalDate.now()
        val report = reportDataService.getCollectionsReport(tenantId, from, to)
        val headers = arrayOf("Loan Code", "Lender", "Currency", "Period", "Due Date", "Expected", "Collected", "Shortfall", "Status")
        val data = report.entries.map { r ->
            arrayOf(r.loanCode, r.lenderName, r.currency, r.periodNumber.toString(), r.dueDate, r.expected.toPlainString(), r.collected.toPlainString(), r.shortfall.toPlainString(), r.status)
        }
        return Pair(data, headers)
    }

    private fun generateOverdueAgingExport(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val report = reportDataService.getOverdueAgingReport(tenantId)
        val headers = arrayOf("Loan Code", "Lender", "Currency", "Due Date", "Expected Amount", "Outstanding", "Days Overdue", "Aging Bucket")
        val data = report.entries.map { r ->
            arrayOf(r.loanCode, r.lenderName, r.currency, r.dueDate, r.expectedAmount.toPlainString(), r.outstanding.toPlainString(), r.daysOverdue.toString(), r.bucket)
        }
        return Pair(data, headers)
    }

    private fun generateLoanBookExport(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val report = reportDataService.getLoanBookReport(tenantId, null)
        val headers = arrayOf("Loan Code", "Lender", "Status", "Currency", "Principal", "Interest Rate", "Monthly Repayment", "Repaid", "Outstanding", "Disbursement", "Maturity", "Periods", "Completed", "Remaining", "Next Due", "Next Amount")
        val data = report.loans.map { r ->
            arrayOf(
                r.loanCode, r.lenderCode, r.status, r.currency,
                r.principal.toPlainString(), r.interestRate.toPlainString(),
                r.monthlyRepayment?.toPlainString() ?: "", r.totalRepaid.toPlainString(), r.outstanding.toPlainString(),
                r.disbursementDate ?: "", r.maturityDate ?: "",
                r.totalPeriods.toString(), r.completedPeriods.toString(), r.remainingPeriods.toString(),
                r.nextDueDate ?: "", r.nextDueAmount?.toPlainString() ?: ""
            )
        }
        return Pair(data, headers)
    }

    private fun generatePaymentHistoryExport(tenantId: UUID, dateFrom: LocalDate?, dateTo: LocalDate?): Pair<List<Array<String>>, Array<String>> {
        val from = dateFrom ?: LocalDate.now().minusMonths(3)
        val to = dateTo ?: LocalDate.now()
        val report = reportDataService.getPaymentHistoryReport(tenantId, from, to)
        val headers = arrayOf("Payment Date", "Loan Code", "Lender", "Amount", "Currency", "Method", "Reference", "Status", "Recorded By", "Recorded At")
        val data = report.payments.map { r ->
            arrayOf(r.paymentDate, r.loanCode, r.lenderName, r.amount.toPlainString(), r.currency, r.method, r.reference ?: "", r.status, r.recordedBy ?: "", r.recordedAt)
        }
        return Pair(data, headers)
    }

    private fun generateTaskPerformanceExport(tenantId: UUID, dateFrom: LocalDate?, dateTo: LocalDate?): Pair<List<Array<String>>, Array<String>> {
        val from = dateFrom ?: LocalDate.now().minusMonths(3)
        val to = dateTo ?: LocalDate.now()
        val report = reportDataService.getTaskPerformanceReport(tenantId, from, to)
        val headers = arrayOf("Title", "Category", "Assigned To", "Status", "Priority", "Due Date", "Completed At", "Days to Complete", "Overdue")
        val data = report.tasks.map { r ->
            arrayOf(r.title, r.category ?: "", r.assignedTo ?: "", r.status, r.priority, r.dueDate ?: "", r.completedAt ?: "", r.daysToComplete?.toString() ?: "", if (r.isOverdue) "Yes" else "No")
        }
        return Pair(data, headers)
    }

    private fun generateDisbursementsExport(tenantId: UUID, dateFrom: LocalDate?, dateTo: LocalDate?): Pair<List<Array<String>>, Array<String>> {
        val from = dateFrom ?: LocalDate.now().minusMonths(12)
        val to = dateTo ?: LocalDate.now()
        val report = reportDataService.getDisbursementReport(tenantId, from, to)
        val headers = arrayOf("Loan Code", "Lender", "Currency", "Principal", "Interest Rate", "Interest Model", "Disbursement Date", "Maturity Date", "Periods", "Status")
        val data = report.disbursements.map { r ->
            arrayOf(r.loanCode, r.lenderName, r.currency, r.principal.toPlainString(), r.interestRate.toPlainString(), r.interestModel, r.disbursementDate, r.maturityDate ?: "", r.repaymentPeriods.toString(), r.status)
        }
        return Pair(data, headers)
    }

    private fun generateAuditTrailExport(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val report = reportDataService.getAuditTrailReport(tenantId, null, null)
        val headers = arrayOf("Timestamp", "User", "Action", "Entity Type", "Entity ID", "Description")
        val data = report.entries.map { r ->
            arrayOf(r.timestamp, r.userEmail ?: "", r.action, r.entityType, r.entityId ?: "", r.description ?: "")
        }
        return Pair(data, headers)
    }

    private fun generateCsv(headers: Array<String>, data: List<Array<String>>): ByteArray {
        val output = ByteArrayOutputStream()
        val writer = CSVWriter(OutputStreamWriter(output, Charsets.UTF_8))
        writer.writeNext(headers)
        data.forEach { writer.writeNext(it) }
        writer.close()
        return output.toByteArray()
    }

    private fun generateXlsx(headers: Array<String>, data: List<Array<String>>, sheetName: String): ByteArray {
        val workbook = XSSFWorkbook()
        val sheet = workbook.createSheet(sheetName.replace("_", " "))

        // Header style
        val headerStyle = workbook.createCellStyle().apply {
            fillForegroundColor = IndexedColors.GREY_25_PERCENT.index
            fillPattern = FillPatternType.SOLID_FOREGROUND
            val font = workbook.createFont()
            font.bold = true
            setFont(font)
        }

        // Header row
        val headerRow = sheet.createRow(0)
        headers.forEachIndexed { i, h ->
            val cell = headerRow.createCell(i)
            cell.setCellValue(h)
            cell.cellStyle = headerStyle
        }

        // Data rows
        data.forEachIndexed { rowIdx, row ->
            val sheetRow = sheet.createRow(rowIdx + 1)
            row.forEachIndexed { colIdx, value ->
                sheetRow.createCell(colIdx).setCellValue(value)
            }
        }

        // Auto-size columns
        headers.indices.forEach { sheet.autoSizeColumn(it) }

        val output = ByteArrayOutputStream()
        workbook.write(output)
        workbook.close()
        return output.toByteArray()
    }

    private fun getAllowedFormats(tenantId: UUID): List<String> {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier) ?: return listOf("CSV")
        return plan.exportFormats.ifEmpty { listOf("CSV") }
    }
}
