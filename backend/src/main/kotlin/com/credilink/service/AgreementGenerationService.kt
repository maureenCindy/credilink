package com.credilink.service

import com.credilink.entity.Loan
import com.credilink.entity.LoanDocument
import com.credilink.entity.Portfolio
import com.credilink.entity.Tenant
import com.credilink.enums.LoanDocumentType
import com.credilink.repository.LoanDocumentRepository
import org.apache.poi.xwpf.usermodel.XWPFDocument
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.io.ByteArrayOutputStream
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
     * Generate a pre-filled agreement document from the tenant's template for a given loan.
     * Replaces all {{TAG}} placeholders with actual loan/lender/org values.
     * Saves the generated document as a loan document of type AGREEMENT.
     */
    @Transactional
    fun generateForLoan(loan: Loan, tenant: Tenant) {
        val portfolio = loan.portfolio ?: return
        val templatePath = portfolio.agreementTemplatePath ?: return
        val templateFileName = templatePath.substringAfterLast('/').ifBlank { "template.docx" }

        // Only DOCX templates support placeholder filling
        if (!templateFileName.endsWith(".docx", ignoreCase = true)) {
            // For PDF templates, we can't fill placeholders — just skip generation.
            // User will need to upload the signed document manually.
            return
        }

        val templateBytes = fileStorageService.loadBytes(templatePath)
        val lender = loan.lender ?: return
        val today = LocalDate.now()

        val replacements = buildMap {
            // Lender tags
            put("INVESTOR_FULL_NAME", "${lender.firstName ?: ""} ${lender.surname ?: ""}".trim())
            put("INVESTOR_CODE", lender.lenderCode ?: "")
            put("INVESTOR_ID_NUMBER", lender.nationalId ?: "")
            put("INVESTOR_EMAIL", lender.email ?: "")
            put("INVESTOR_PHONE", lender.phone ?: "")
            put("INVESTOR_ADDRESS", lender.physicalAddress ?: "")
            put("INVESTOR_NATIONALITY", "")

            // Loan tags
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
            put("LOAN_INTEREST_MODEL", loan.interestModel?.name ?: "")
            put("LOAN_ASSET_CLASS", loan.assetClass ?: "")

            // Org tags
            put("ORG_NAME", tenant.name ?: "")
            put("ORG_ADDRESS", "")
            put("ORG_REG_NUMBER", "")

            // Date tags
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

        val tenantId = loan.tenantId ?: return
        val generatedFileName = "Agreement_${loan.loanCode}.docx"
        val filePath = fileStorageService.storeBytes(
            bytes, tenantId, "loan/${loan.id}", generatedFileName
        )

        val document = LoanDocument().apply {
            this.loan = loan
            this.documentType = LoanDocumentType.AGREEMENT
            this.fileName = generatedFileName
            this.filePath = filePath
            this.uploadedBy = loan.createdBy
            this.uploadedAt = Instant.now()
            this.tenantId = tenantId
        }
        loanDocumentRepository.save(document)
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
