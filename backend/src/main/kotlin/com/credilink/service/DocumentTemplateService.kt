package com.credilink.service

import com.credilink.entity.PortfolioDocumentTemplate
import com.credilink.enums.LoanDocumentType
import com.credilink.enums.LoanStatus
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioDocumentTemplateRepository
import com.credilink.repository.PortfolioRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.nio.file.Files
import java.nio.file.Path
import java.nio.file.Paths
import java.time.Instant
import java.util.UUID

data class DocumentTemplateResponse(
    val id: String?,
    val documentType: String,
    val handlingMode: String,
    val templateFileName: String?,
    val templateUploadedAt: String?,
    val mergeFields: List<MergeFieldInfo>
)

data class MergeFieldInfo(
    val field: String,
    val description: String
)

data class UpdateHandlingModeRequest(
    val handlingMode: String
)

/**
 * Manages document template configuration per portfolio.
 *
 * Today there's only one live document type — `LOAN_AGREEMENT`. The previous shape carried
 * `REPAYMENT_RECEIPT`, `LENDER_STATEMENT`, and `LENDER_ONBOARDING_FORM` entries with merge
 * field catalogs, but no service ever generated those documents (the `syncLoanAgreementState`
 * guard explicitly returned early for any non-agreement type). When that need lands, restore
 * the entries here and wire a generator. For now, presenting them in the UI was misleading.
 *
 * Handling modes per type:
 * - PLATFORM: template uploaded, platform generates documents using merge fields
 * - EXTERNAL: documents handled outside the platform, uploaded manually per record
 * - DISABLED: document type not used in this portfolio
 */
@Service
class DocumentTemplateService(
    private val templateRepository: PortfolioDocumentTemplateRepository,
    private val portfolioRepository: PortfolioRepository,
    private val loanRepository: LoanRepository,
    private val loanDocumentRepository: LoanDocumentRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        val DOCUMENT_TYPES = listOf(
            "LOAN_AGREEMENT",
        )

        /** Merge fields available per document type */
        val MERGE_FIELDS: Map<String, List<MergeFieldInfo>> = mapOf(
            "LOAN_AGREEMENT" to listOf(
                MergeFieldInfo("{{lender_name}}", "Lender name, using company name for company lenders"),
                MergeFieldInfo("{{lender_code}}", "Unique lender reference code"),
                MergeFieldInfo("{{lender_email}}", "Lender email address"),
                MergeFieldInfo("{{lender_phone}}", "Lender phone number"),
                MergeFieldInfo("{{lender_id_number}}", "Lender ID or registration number"),
                MergeFieldInfo("{{lender_address}}", "Lender address"),
                MergeFieldInfo("{{lender_type}}", "Individual or company lender type"),
                MergeFieldInfo("{{lender_company_name}}", "Company name, when the lender is a company"),
                MergeFieldInfo("{{loan_code}}", "Unique loan reference code"),
                MergeFieldInfo("{{loan_product_name}}", "Loan product used for the loan"),
                MergeFieldInfo("{{loan_amount}}", "Principal loan amount"),
                MergeFieldInfo("{{loan_proceeds}}", "Net proceeds advanced to the lender"),
                MergeFieldInfo("{{currency}}", "Loan currency code"),
                MergeFieldInfo("{{interest_rate}}", "Nominal interest rate"),
                MergeFieldInfo("{{effective_rate}}", "Calculated effective interest rate"),
                MergeFieldInfo("{{rate_frequency}}", "Rate frequency, such as PA or PM"),
                MergeFieldInfo("{{interest_model}}", "Interest model or product interest method"),
                MergeFieldInfo("{{loan_term}}", "Loan duration in months"),
                MergeFieldInfo("{{tenor_days}}", "Loan duration in days"),
                MergeFieldInfo("{{start_date}}", "Loan disbursement/start date"),
                MergeFieldInfo("{{maturity_date}}", "Loan maturity date"),
                MergeFieldInfo("{{repayment_frequency}}", "How often repayments are due"),
                MergeFieldInfo("{{repayment_periods}}", "Number of repayment periods"),
                MergeFieldInfo("{{repayment_amount}}", "Expected repayment amount per period"),
                MergeFieldInfo("{{total_interest}}", "Total interest expected over the loan"),
                MergeFieldInfo("{{maturity_amount}}", "Total amount expected at maturity"),
                MergeFieldInfo("{{portfolio_name}}", "Name of the portfolio"),
                MergeFieldInfo("{{portfolio_currency}}", "Default currency of the portfolio"),
                MergeFieldInfo("{{organisation_name}}", "Organisation or tenant name"),
                MergeFieldInfo("{{organisation_phone}}", "Organisation phone number"),
                MergeFieldInfo("{{organisation_country}}", "Organisation country"),
                MergeFieldInfo("{{today_date}}", "Current date"),
            ),
        )

        private val UPLOAD_DIR = "uploads/templates"
    }

    @Transactional(readOnly = true)
    fun getAll(portfolioId: UUID, tenantId: UUID): List<DocumentTemplateResponse> {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        val existing = templateRepository.findByPortfolioId(portfolioId)
            .associateBy { it.documentType }

        return DOCUMENT_TYPES.map { type ->
            val template = existing[type]
            DocumentTemplateResponse(
                id = template?.id?.toString(),
                documentType = type,
                handlingMode = template?.handlingMode ?: "DISABLED",
                templateFileName = template?.templateFileName,
                templateUploadedAt = template?.templateUploadedAt?.toString(),
                mergeFields = MERGE_FIELDS[type] ?: emptyList()
            )
        }
    }

    @Transactional
    fun updateHandlingMode(portfolioId: UUID, documentType: String, tenantId: UUID, mode: String): DocumentTemplateResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        require(documentType in DOCUMENT_TYPES) { "Invalid document type: $documentType" }
        require(mode in listOf("PLATFORM", "EXTERNAL", "DISABLED")) { "Invalid mode: $mode" }

        val template = templateRepository.findByPortfolioIdAndDocumentType(portfolioId, documentType)
            ?: PortfolioDocumentTemplate().apply {
                this.portfolio = portfolio
                this.documentType = documentType
            }

        template.handlingMode = mode
        template.updatedAt = Instant.now()
        val saved = templateRepository.save(template)
        syncLoanAgreementState(portfolioId, documentType, mode)

        return DocumentTemplateResponse(
            id = saved.id.toString(),
            documentType = saved.documentType,
            handlingMode = saved.handlingMode,
            templateFileName = saved.templateFileName,
            templateUploadedAt = saved.templateUploadedAt?.toString(),
            mergeFields = MERGE_FIELDS[documentType] ?: emptyList()
        )
    }

    @Transactional
    fun uploadTemplate(portfolioId: UUID, documentType: String, tenantId: UUID, file: MultipartFile): DocumentTemplateResponse {
        com.credilink.util.assertFileWithinSizeLimit(file)

        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        require(documentType in DOCUMENT_TYPES) { "Invalid document type: $documentType" }

        val template = templateRepository.findByPortfolioIdAndDocumentType(portfolioId, documentType)
            ?: PortfolioDocumentTemplate().apply {
                this.portfolio = portfolio
                this.documentType = documentType
                this.handlingMode = "PLATFORM"
            }

        // Save file
        val dir = Paths.get(UPLOAD_DIR, tenantId.toString(), portfolioId.toString())
        Files.createDirectories(dir)
        val fileName = "${documentType}_${System.currentTimeMillis()}_${file.originalFilename}"
        val filePath = dir.resolve(fileName)
        file.transferTo(filePath.toFile())

        template.templateFileName = file.originalFilename
        template.templateFilePath = filePath.toString()
        template.templateUploadedAt = Instant.now()
        template.handlingMode = "PLATFORM"
        template.updatedAt = Instant.now()
        val saved = templateRepository.save(template)
        syncLoanAgreementState(portfolioId, documentType, "PLATFORM")

        log.info("Uploaded template {} for portfolio {} type {}", fileName, portfolioId, documentType)

        return DocumentTemplateResponse(
            id = saved.id.toString(),
            documentType = saved.documentType,
            handlingMode = saved.handlingMode,
            templateFileName = saved.templateFileName,
            templateUploadedAt = saved.templateUploadedAt?.toString(),
            mergeFields = MERGE_FIELDS[documentType] ?: emptyList()
        )
    }

    private fun syncLoanAgreementState(portfolioId: UUID, documentType: String, mode: String) {
        // `DOCUMENT_TYPES` is a single-element list (LOAN_AGREEMENT) after the v1 cleanup, so
        // this defensive check would never reject. Kept as a no-op guard so the call site can
        // pass any `documentType` and the function remains correct if more types return.
        if (documentType != "LOAN_AGREEMENT") return

        val draftLoans = loanRepository.findByPortfolioIdAndStatus(portfolioId, LoanStatus.DRAFT)
        draftLoans.forEach { loan ->
            loan.documentState = when {
                mode == "DISABLED" -> "NOT_REQUIRED"
                loanDocumentRepository.existsByLoanIdAndDocumentTypeInAndTenantId(
                    loan.id!!,
                    listOf(LoanDocumentType.SIGNED_AGREEMENT, LoanDocumentType.AGREEMENT),
                    loan.tenantId!!,
                ) -> "SIGNED"
                else -> "PENDING"
            }
        }
        if (draftLoans.isNotEmpty()) loanRepository.saveAll(draftLoans)
    }
}
