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
    private val investorRepository: InvestorRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentRepository: PaymentRepository,
    private val tenantRepository: TenantRepository,
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val auditService: AuditService
) {

    companion object {
        val REPORT_TYPES = listOf(
            ReportTypeInfo("LOAN_PORTFOLIO", "Loan Portfolio", "All loans with status, principal, rates, and maturity dates"),
            ReportTypeInfo("REPAYMENT_SUMMARY", "Repayment Summary", "Repayment schedule with payment status and variances"),
            ReportTypeInfo("PAYMENT_HISTORY", "Payment History", "All recorded payments with approval status"),
            ReportTypeInfo("INVESTOR_SUMMARY", "Investor Summary", "All investors with contact info and loan counts"),
        )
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

        val (data, headers) = when (request.type) {
            "LOAN_PORTFOLIO" -> generateLoanPortfolio(tenantId)
            "REPAYMENT_SUMMARY" -> generateRepaymentSummary(tenantId)
            "PAYMENT_HISTORY" -> generatePaymentHistory(tenantId)
            "INVESTOR_SUMMARY" -> generateInvestorSummary(tenantId)
            else -> throw IllegalArgumentException("Unknown report type: ${request.type}")
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.EXPORT,
            entityType = "Report",
            description = "Generated ${request.type} report in $format format (${data.size} rows)"
        )

        return when (format) {
            "CSV" -> Pair(generateCsv(headers, data), "text/csv")
            "XLSX" -> Pair(generateXlsx(headers, data, request.type), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            else -> throw IllegalArgumentException("Unsupported format: $format")
        }
    }

    private fun generateLoanPortfolio(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Loan Code", "Investor", "Status", "Currency", "Principal", "Interest Rate", "Interest Model", "Disbursement Date", "Maturity Date", "Repayment Periods")
        val loans = loanRepository.findByTenantId(tenantId, org.springframework.data.domain.Pageable.unpaged()).content
        val data = loans.map { loan ->
            val investorName = loan.investor?.let { "${it.firstName} ${it.surname}" } ?: "—"
            arrayOf(
                loan.loanCode ?: "", investorName, loan.status.name, loan.currency ?: "",
                loan.principalAmount?.toPlainString() ?: "0", loan.interestRate?.toPlainString() ?: "0",
                loan.interestModel?.name ?: "", loan.disbursementDate?.toString() ?: "",
                loan.maturityDate?.toString() ?: "", loan.repaymentPeriods?.toString() ?: ""
            )
        }
        return Pair(data, headers)
    }

    private fun generateRepaymentSummary(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Loan Code", "Period", "Due Date", "Expected Amount", "Actual Paid", "Variance", "Outstanding", "Status")
        val schedules = repaymentScheduleRepository.findAll().filter { it.tenantId == tenantId }
        val data = schedules.map { s ->
            val loanCode = s.loan?.loanCode ?: "—"
            arrayOf(
                loanCode, s.periodNumber?.toString() ?: "", s.dueDate?.toString() ?: "",
                s.expectedAmount?.toPlainString() ?: "0", s.actualAmountPaid?.toPlainString() ?: "0",
                s.variance?.toPlainString() ?: "0", s.outstandingBalance?.toPlainString() ?: "0",
                s.status.name
            )
        }
        return Pair(data, headers)
    }

    private fun generatePaymentHistory(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Payment Date", "Loan", "Amount", "Currency", "Method", "Reference", "Status", "Recorded At")
        val payments = paymentRepository.findByTenantId(tenantId, org.springframework.data.domain.Pageable.unpaged()).content
        val data = payments.map { p ->
            val loan = loanRepository.findById(p.loanId!!).orElse(null)
            arrayOf(
                p.paymentDate?.toString() ?: "", loan?.loanCode ?: "—",
                p.amount?.toPlainString() ?: "0", p.currency ?: "",
                p.paymentMethod?.name?.replace("_", " ") ?: "", p.paymentReference ?: "",
                p.status.name.replace("_", " "), p.createdAt?.toString() ?: ""
            )
        }
        return Pair(data, headers)
    }

    private fun generateInvestorSummary(tenantId: UUID): Pair<List<Array<String>>, Array<String>> {
        val headers = arrayOf("Investor Code", "Name", "Email", "Phone", "Nationality", "Status", "Active Loans")
        val investors = investorRepository.findAll().filter { it.tenantId == tenantId }
        val data = investors.map { inv ->
            val loanCount = loanRepository.findByInvestorIdAndTenantId(inv.id!!, tenantId)
                .count { it.status != LoanStatus.CLOSED }
            arrayOf(
                inv.investorCode ?: "", "${inv.firstName} ${inv.surname}",
                inv.email ?: "", inv.phone ?: "", inv.nationality ?: "",
                inv.status.name, loanCount.toString()
            )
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
        val features = plan.features ?: ""
        val formats = mutableListOf("CSV")
        if (features.contains("excel_reports")) formats.add("XLSX")
        if (features.contains("pdf_reports")) formats.add("PDF")
        return formats
    }
}
