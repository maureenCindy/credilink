package com.credilink.service

import com.credilink.enums.AuditAction
import com.credilink.exception.BadRequestException
import com.credilink.repository.TenantRepository
import org.apache.poi.xwpf.usermodel.XWPFDocument
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.io.ByteArrayInputStream
import java.time.Instant
import java.util.UUID

data class TagAnalysisResult(
    val fileName: String,
    val fileSize: Long,
    val fileType: String,
    val recognizedTags: List<String>,
    val unrecognizedTags: List<String>,
    val totalSupported: Int,
)

@Service
class AgreementTemplateService(
    private val tenantRepository: TenantRepository,
    private val fileStorageService: FileStorageService,
    private val auditService: AuditService,
) {
    companion object {
        val SUPPORTED_TAGS = setOf(
            // Investor
            "INVESTOR_FULL_NAME", "INVESTOR_CODE", "INVESTOR_ID_NUMBER",
            "INVESTOR_EMAIL", "INVESTOR_PHONE", "INVESTOR_ADDRESS",
            "INVESTOR_NATIONALITY",
            // Loan
            "LOAN_CODE", "LOAN_CURRENCY", "LOAN_PRINCIPAL_AMOUNT", "LOAN_PROCEEDS",
            "LOAN_INTEREST_RATE", "LOAN_EFFECTIVE_RATE",
            "LOAN_DISBURSEMENT_DATE", "LOAN_MATURITY_DATE",
            "LOAN_TENOR_MONTHS", "LOAN_TENOR_DAYS",
            "LOAN_TOTAL_INTEREST", "LOAN_MATURITY_AMOUNT",
            "LOAN_MONTHLY_REPAYMENT", "LOAN_REPAYMENT_PERIODS",
            "LOAN_INTEREST_MODEL", "LOAN_ASSET_CLASS",
            // Organisation / Date
            "ORG_NAME", "ORG_ADDRESS", "ORG_REG_NUMBER",
            "AGREEMENT_DATE", "AGREEMENT_YEAR",
        )

        private val TAG_PATTERN = Regex("\\{\\{([A-Z_]+)\\}\\}")
        private val ALLOWED_TYPES = setOf(
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
        private const val MAX_FILE_SIZE = 10 * 1024 * 1024L // 10MB
    }

    fun getTemplateFile(tenantId: UUID): Pair<org.springframework.core.io.Resource, String> {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val filePath = tenant.agreementTemplateFilePath
            ?: throw BadRequestException("No template uploaded")
        val fileName = tenant.agreementTemplateFileName ?: "template"
        return fileStorageService.loadAsResource(filePath) to fileName
    }

    fun getTemplateBytes(tenantId: UUID): Pair<ByteArray, String> {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val filePath = tenant.agreementTemplateFilePath
            ?: throw BadRequestException("No template uploaded")
        val fileName = tenant.agreementTemplateFileName ?: "template"
        return fileStorageService.loadBytes(filePath) to fileName
    }

    fun analyzeTemplate(file: MultipartFile): TagAnalysisResult {
        validateFile(file)
        val bytes = file.bytes
        val mimeType = file.contentType ?: ""
        val text = extractText(bytes, mimeType)
        return buildAnalysis(text, file.originalFilename ?: "unknown", file.size, mimeType)
    }

    @Transactional
    fun uploadTemplate(tenantId: UUID, userId: UUID, file: MultipartFile): TagAnalysisResult {
        validateFile(file)

        // Read bytes once — used for both analysis and storage
        val bytes = file.bytes
        val mimeType = file.contentType ?: ""
        val text = extractText(bytes, mimeType)
        val analysis = buildAnalysis(text, file.originalFilename ?: "unknown", file.size, mimeType)

        val tenant = tenantRepository.findById(tenantId).orElseThrow()

        // Delete old template file if exists
        tenant.agreementTemplateFilePath?.let { fileStorageService.delete(it) }

        // Store new file from bytes (file.transferTo() fails after file.bytes is called)
        val filePath = fileStorageService.storeBytes(bytes, tenantId, "agreement-templates", file.originalFilename ?: "template")

        tenant.agreementTemplateFileName = file.originalFilename
        tenant.agreementTemplateFilePath = filePath
        tenant.agreementTemplateUploadedAt = Instant.now()
        tenantRepository.save(tenant)

        auditService.log(
            tenantId = tenantId, userId = userId,
            action = AuditAction.UPDATE, entityType = "Tenant",
            entityId = tenantId,
            description = "Uploaded agreement template: ${file.originalFilename}",
        )

        return analysis
    }

    private fun validateFile(file: MultipartFile) {
        if (file.isEmpty) throw BadRequestException("File is empty")
        if (file.size > MAX_FILE_SIZE) throw BadRequestException("File size must be under 10MB")
        val mimeType = file.contentType ?: throw BadRequestException("Unknown file type")
        if (mimeType !in ALLOWED_TYPES) {
            throw BadRequestException("Only .docx and .pdf files are supported")
        }
    }

    private fun buildAnalysis(text: String, fileName: String, fileSize: Long, fileType: String): TagAnalysisResult {
        val foundTags = TAG_PATTERN.findAll(text).map { it.groupValues[1] }.toSet()
        val recognized = foundTags.filter { it in SUPPORTED_TAGS }.sorted()
        val unrecognized = foundTags.filter { it !in SUPPORTED_TAGS }.sorted()

        return TagAnalysisResult(
            fileName = fileName,
            fileSize = fileSize,
            fileType = fileType,
            recognizedTags = recognized,
            unrecognizedTags = unrecognized,
            totalSupported = SUPPORTED_TAGS.size,
        )
    }

    private fun extractText(bytes: ByteArray, mimeType: String): String {
        return when (mimeType) {
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ->
                extractDocxText(bytes)
            "application/pdf" ->
                extractPdfText(bytes)
            else -> ""
        }
    }

    private fun extractDocxText(bytes: ByteArray): String {
        return XWPFDocument(ByteArrayInputStream(bytes)).use { doc ->
            val sb = StringBuilder()
            for (paragraph in doc.paragraphs) {
                sb.appendLine(paragraph.text)
            }
            for (table in doc.tables) {
                for (row in table.rows) {
                    for (cell in row.tableCells) {
                        sb.appendLine(cell.text)
                    }
                }
            }
            sb.toString()
        }
    }

    private fun extractPdfText(bytes: ByteArray): String {
        return org.apache.pdfbox.Loader.loadPDF(bytes).use { doc ->
            org.apache.pdfbox.text.PDFTextStripper().getText(doc)
        }
    }
}
