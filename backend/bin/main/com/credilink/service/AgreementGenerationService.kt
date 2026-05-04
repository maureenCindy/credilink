package com.credilink.service

import com.credilink.entity.Loan
import com.credilink.entity.LoanDocument
import com.credilink.entity.PortfolioDocumentTemplate
import com.credilink.entity.Tenant
import com.credilink.enums.LoanDocumentType
import com.credilink.repository.LoanDocumentRepository
import org.apache.poi.xwpf.usermodel.XWPFDocument
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.io.ByteArrayOutputStream
import java.nio.file.Files
import java.nio.file.Paths
import java.time.Instant
import java.time.LocalDate
import java.time.format.DateTimeFormatter

@Service
class AgreementGenerationService(
    private val fileStorageService: FileStorageService,
    private val loanDocumentRepository: LoanDocumentRepository,
) {
    companion object {
        private val DATE_FMT = DateTimeFormatter.ofPattern("dd MMMM yyyy")
    }

    /**
     * Generate a pre-filled agreement document from the portfolio's template for a given loan.
     * Replaces all {{TAG}} placeholders with actual loan/lender/org values.
     * Saves the generated document separately from signed agreements so it cannot unlock activation.
     */
    @Transactional
    fun generateForLoan(loan: Loan, tenant: Tenant, template: PortfolioDocumentTemplate): Boolean {
        val templatePath = template.templateFilePath ?: return false
        val templateFileName = templatePath.substringAfterLast('/').ifBlank { "template.docx" }

        // Only DOCX templates support placeholder filling
        if (!templateFileName.endsWith(".docx", ignoreCase = true)) {
            // For PDF templates, we can't fill placeholders — just skip generation.
            // User will need to upload the signed document manually.
            return false
        }

        val templateBytes = loadTemplateBytes(templatePath)
        val lender = loan.lender ?: return false
        val portfolio = loan.portfolio
        val today = LocalDate.now()
        val lenderName = lender.companyName?.takeIf { it.isNotBlank() }
            ?: "${lender.firstName ?: ""} ${lender.surname ?: ""}".trim()
        val interestModel = loan.interestModelSnapshot?.get("interestMethod")?.toString()
            ?: loan.interestModel?.name
            ?: ""

        val replacements = buildMap {
            // Official lowercase placeholders.
            put("lender_name", lenderName)
            put("lender_code", lender.lenderCode ?: "")
            put("lender_email", lender.email ?: "")
            put("lender_phone", lender.phone ?: "")
            put("lender_id_number", lender.idNumber ?: "")
            put("lender_address", lender.address ?: "")
            put("lender_type", lender.lenderType)
            put("lender_company_name", lender.companyName ?: "")
            put("loan_code", loan.loanCode ?: "")
            put("loan_product_name", loan.loanProduct?.name ?: "")
            put("loan_amount", loan.principalAmount?.toPlainString() ?: "")
            put("loan_proceeds", loan.proceeds?.toPlainString() ?: "")
            put("currency", loan.currency ?: "")
            put("interest_rate", loan.interestRate?.toPlainString() ?: "")
            put("effective_rate", loan.effectiveRate?.toPlainString() ?: "")
            put("rate_frequency", loan.rateFrequency ?: "")
            put("interest_model", interestModel)
            put("loan_term", loan.tenorMonths?.toPlainString() ?: "")
            put("tenor_days", loan.tenorDays?.toString() ?: "")
            put("start_date", loan.disbursementDate?.format(DATE_FMT) ?: "")
            put("maturity_date", loan.maturityDate?.format(DATE_FMT) ?: "")
            put("repayment_frequency", loan.paymentFrequency ?: "")
            put("repayment_periods", loan.repaymentPeriods?.toString() ?: "")
            put("repayment_amount", loan.monthlyRepayment?.toPlainString() ?: "")
            put("monthly_repayment", loan.monthlyRepayment?.toPlainString() ?: "")
            put("total_interest", loan.totalInterest?.toPlainString() ?: "")
            put("maturity_amount", loan.maturityAmount?.toPlainString() ?: "")
            put("portfolio_name", portfolio?.name ?: "")
            put("portfolio_currency", portfolio?.defaultCurrency ?: "")
            put("organisation_name", tenant.name ?: "")
            put("organisation_phone", tenant.phone ?: "")
            put("organisation_country", tenant.country ?: "")
            put("today_date", today.format(DATE_FMT))

            // Backward-compatible aliases for existing uploaded templates.
            put("INVESTOR_FULL_NAME", lenderName)
            put("INVESTOR_CODE", lender.lenderCode ?: "")
            put("INVESTOR_ID_NUMBER", lender.idNumber ?: "")
            put("INVESTOR_EMAIL", lender.email ?: "")
            put("INVESTOR_PHONE", lender.phone ?: "")
            put("INVESTOR_ADDRESS", lender.address ?: "")
            put("LOAN_CODE", loan.loanCode ?: "")
            put("LOAN_CURRENCY", loan.currency ?: "")
            put("LOAN_PRINCIPAL_AMOUNT", loan.principalAmount?.toPlainString() ?: "")
            put("LOAN_PROCEEDS", loan.proceeds?.toPlainString() ?: "")
            put("LOAN_INTEREST_RATE", loan.interestRate?.toPlainString() ?: "")
            put("LOAN_EFFECTIVE_RATE", loan.effectiveRate?.toPlainString() ?: "")
            put("LOAN_DISBURSEMENT_DATE", loan.disbursementDate?.format(DATE_FMT) ?: "")
            put("LOAN_MATURITY_DATE", loan.maturityDate?.format(DATE_FMT) ?: "")
            put("LOAN_TENOR_MONTHS", loan.tenorMonths?.toPlainString() ?: "")
            put("LOAN_TENOR_DAYS", loan.tenorDays?.toString() ?: "")
            put("LOAN_TOTAL_INTEREST", loan.totalInterest?.toPlainString() ?: "")
            put("LOAN_MATURITY_AMOUNT", loan.maturityAmount?.toPlainString() ?: "")
            put("LOAN_MONTHLY_REPAYMENT", loan.monthlyRepayment?.toPlainString() ?: "")
            put("LOAN_REPAYMENT_PERIODS", loan.repaymentPeriods?.toString() ?: "")
            put("LOAN_INTEREST_MODEL", interestModel)
            put("ORG_NAME", tenant.name ?: "")
            put("AGREEMENT_DATE", today.format(DATE_FMT))
            put("AGREEMENT_YEAR", today.year.toString())
        }

        // Open DOCX, replace placeholders, write to bytes
        val bytes = java.io.ByteArrayInputStream(templateBytes).use { input ->
            XWPFDocument(input).use { doc ->
                fillPlaceholders(doc, replacements)
                val out = ByteArrayOutputStream()
                doc.write(out)
                out.toByteArray()
            }
        }

        val tenantId = loan.tenantId ?: return false
        val generatedFileName = "Agreement_${loan.loanCode}.docx"
        val filePath = fileStorageService.storeBytes(
            bytes, tenantId, "loan/${loan.id}", generatedFileName
        )

        val document = LoanDocument().apply {
            this.loan = loan
            this.documentType = LoanDocumentType.GENERATED_AGREEMENT
            this.fileName = generatedFileName
            this.filePath = filePath
            this.uploadedBy = loan.createdBy
            this.uploadedAt = Instant.now()
            this.tenantId = tenantId
        }
        loanDocumentRepository.save(document)
        return true
    }

    @Transactional
    fun regenerateForLoan(loan: Loan, tenant: Tenant, template: PortfolioDocumentTemplate): Boolean {
        val loanId = loan.id ?: return false
        val tenantId = loan.tenantId ?: return false
        val existingDrafts = loanDocumentRepository.findByLoanIdAndDocumentTypeAndTenantId(
            loanId, LoanDocumentType.GENERATED_AGREEMENT, tenantId
        )
        existingDrafts.forEach { document ->
            document.filePath?.let { deleteGeneratedFile(it) }
        }
        if (existingDrafts.isNotEmpty()) loanDocumentRepository.deleteAll(existingDrafts)
        return generateForLoan(loan, tenant, template)
    }

    fun deleteGeneratedFile(filePath: String) {
        fileStorageService.delete(filePath)
    }

    private fun loadTemplateBytes(templatePath: String): ByteArray {
        val localPath = Paths.get(templatePath)
        return if (Files.exists(localPath)) {
            Files.readAllBytes(localPath)
        } else {
            fileStorageService.loadBytes(templatePath)
        }
    }

    private fun fillPlaceholders(doc: XWPFDocument, replacements: Map<String, String>) {
        // Replace in paragraphs
        for (paragraph in doc.paragraphs) {
            for (run in paragraph.runs) {
                var text = run.getText(0) ?: continue
                for ((tag, value) in replacements) {
                    text = text.replace("{{$tag}}", value)
                }
                run.setText(text, 0)
            }
        }
        // Replace in tables
        for (table in doc.tables) {
            for (row in table.rows) {
                for (cell in row.tableCells) {
                    for (paragraph in cell.paragraphs) {
                        for (run in paragraph.runs) {
                            var text = run.getText(0) ?: continue
                            for ((tag, value) in replacements) {
                                text = text.replace("{{$tag}}", value)
                            }
                            run.setText(text, 0)
                        }
                    }
                }
            }
        }
        // Replace in headers and footers
        for (header in doc.headerList) {
            for (paragraph in header.paragraphs) {
                for (run in paragraph.runs) {
                    var text = run.getText(0) ?: continue
                    for ((tag, value) in replacements) {
                        text = text.replace("{{$tag}}", value)
                    }
                    run.setText(text, 0)
                }
            }
        }
        for (footer in doc.footerList) {
            for (paragraph in footer.paragraphs) {
                for (run in paragraph.runs) {
                    var text = run.getText(0) ?: continue
                    for ((tag, value) in replacements) {
                        text = text.replace("{{$tag}}", value)
                    }
                    run.setText(text, 0)
                }
            }
        }
    }
}
