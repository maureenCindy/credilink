package com.credilink.service

import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.entity.KycDocument
import com.credilink.entity.LoanDocument
import com.credilink.enums.KycDocumentType
import com.credilink.enums.LoanDocumentType
import com.credilink.enums.LoanStatus
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.LenderRepository
import com.credilink.repository.KycDocumentRepository
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioDocumentTemplateRepository
import com.credilink.util.assertFileWithinSizeLimit
import org.springframework.core.io.Resource
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.time.Instant
import java.util.UUID

@Service
class DocumentService(
    private val fileStorageService: FileStorageService,
    private val kycDocumentRepository: KycDocumentRepository,
    private val loanDocumentRepository: LoanDocumentRepository,
    private val lenderRepository: LenderRepository,
    private val loanRepository: LoanRepository,
    private val portfolioDocumentTemplateRepository: PortfolioDocumentTemplateRepository,
    private val userRepository: com.credilink.repository.UserRepository,
) {

    @Transactional
    fun uploadKycDocument(
        lenderId: UUID,
        tenantId: UUID,
        userId: UUID,
        file: MultipartFile,
        documentType: String
    ): KycDocumentResponse {
        assertFileWithinSizeLimit(file)

        val lender = lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        val type = try {
            KycDocumentType.valueOf(documentType)
        } catch (e: IllegalArgumentException) {
            throw BadRequestException("Invalid KYC document type: $documentType")
        }

        val filePath = fileStorageService.store(file, tenantId, "kyc/$lenderId")

        val document = KycDocument().apply {
            this.lender = lender
            this.documentType = type
            this.fileName = file.originalFilename ?: "unknown"
            this.filePath = filePath
            this.fileSize = file.size
            this.mimeType = file.contentType
            this.uploadedAt = Instant.now()
            this.uploadedBy = userId
            this.tenantId = tenantId
        }

        return kycDocumentRepository.save(document).toResponse()
    }

    @Transactional(readOnly = true)
    fun getKycDocuments(lenderId: UUID, tenantId: UUID): List<KycDocumentResponse> {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        return kycDocumentRepository.findByLenderIdAndTenantId(lenderId, tenantId).map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun downloadKycDocument(lenderId: UUID, documentId: UUID, tenantId: UUID): Pair<Resource, KycDocument> {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        // Tenant-scoped lookup — guards against cross-tenant enumeration via guessed UUIDs.
        val document = kycDocumentRepository.findByIdAndTenantId(documentId, tenantId)
            ?: throw ResourceNotFoundException("KYC document not found")

        if (document.lender?.id != lenderId) {
            throw ResourceNotFoundException("KYC document not found for this lender")
        }

        val resource = fileStorageService.loadAsResource(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        return Pair(resource, document)
    }

    @Transactional
    fun deleteKycDocument(documentId: UUID, tenantId: UUID) {
        // Tenant-scoped lookup — the previous code loaded the row first then post-checked
        // tenantId, which exposed existence-by-id information across tenants.
        val document = kycDocumentRepository.findByIdAndTenantId(documentId, tenantId)
            ?: throw ResourceNotFoundException("KYC document not found")

        fileStorageService.delete(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        kycDocumentRepository.delete(document)
    }

    @Transactional
    fun uploadLoanDocument(
        loanId: UUID,
        tenantId: UUID,
        userId: UUID,
        file: MultipartFile,
        documentType: String
    ): LoanDocumentResponse {
        assertFileWithinSizeLimit(file)

        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val type = try {
            LoanDocumentType.valueOf(documentType)
        } catch (e: IllegalArgumentException) {
            throw BadRequestException("Invalid loan document type: $documentType")
        }

        val filePath = fileStorageService.store(file, tenantId, "loan/$loanId")

        val document = LoanDocument().apply {
            this.loan = loan
            this.documentType = type
            this.fileName = file.originalFilename ?: "unknown"
            this.filePath = filePath
            this.uploadedAt = Instant.now()
            this.uploadedBy = userId
            this.tenantId = tenantId
        }

        val saved = loanDocumentRepository.save(document)
        if (type == LoanDocumentType.SIGNED_AGREEMENT || type == LoanDocumentType.AGREEMENT) {
            loan.documentState = "SIGNED"
            loanRepository.save(loan)
        }

        return saved.toResponse()
    }

    @Transactional(readOnly = true)
    fun getLoanDocuments(loanId: UUID, tenantId: UUID): List<LoanDocumentResponse> {
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val docs = loanDocumentRepository.findByLoanIdAndTenantId(loanId, tenantId)
        // Resolve uploader display names in a single batched lookup so the row can show
        // "Uploaded by NAME on DATE" — the audit-trail field that was missing before. Falls
        // through to null when the user has been deleted; the frontend renders "—" in that case.
        val uploaderIds = docs.mapNotNull { it.uploadedBy }.distinct()
        val nameById = if (uploaderIds.isEmpty()) emptyMap()
        else userRepository.findAllById(uploaderIds).associate { user ->
            user.id!! to listOfNotNull(user.firstName?.takeIf { it.isNotBlank() }, user.lastName?.takeIf { it.isNotBlank() })
                .joinToString(" ").ifBlank { user.email ?: "" }
        }
        return docs.map { it.toResponse(uploadedByName = it.uploadedBy?.let(nameById::get)) }
    }

    @Transactional(readOnly = true)
    fun downloadLoanDocument(loanId: UUID, documentId: UUID, tenantId: UUID): Pair<Resource, LoanDocument> {
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        // Tenant-scoped lookup — guards against cross-tenant document enumeration.
        val document = loanDocumentRepository.findByIdAndTenantId(documentId, tenantId)
            ?: throw ResourceNotFoundException("Loan document not found")

        if (document.loan?.id != loanId) {
            throw ResourceNotFoundException("Loan document not found for this loan")
        }

        val resource = fileStorageService.loadAsResource(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        return Pair(resource, document)
    }

    @Transactional
    fun deleteLoanDocument(documentId: UUID, tenantId: UUID) {
        // Tenant-scoped lookup — the previous code loaded the row first then post-checked
        // tenantId, which leaked existence-by-id information across tenants.
        val document = loanDocumentRepository.findByIdAndTenantId(documentId, tenantId)
            ?: throw ResourceNotFoundException("Loan document not found")

        // Signed agreements on live (ACTIVE / CLOSED) loans are part of the legal record —
        // deleting them silently would leave `documentState=SIGNED` pointing at nothing and
        // break the audit trail. Block the delete server-side; if the user genuinely needs
        // to remove it (e.g. corrected version), a future workflow should re-open the loan
        // first or replace the doc atomically. The frontend mirrors with a tooltip, but the
        // authoritative gate is here.
        val loan = document.loan
        val isSignedAgreement = document.documentType == LoanDocumentType.SIGNED_AGREEMENT
            || document.documentType == LoanDocumentType.AGREEMENT
        if (isSignedAgreement && loan != null && loan.status != LoanStatus.DRAFT) {
            throw BadRequestException(
                "Signed agreement on a ${loan.status} loan can't be deleted. Re-open the loan to draft first."
            )
        }

        fileStorageService.delete(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        loanDocumentRepository.delete(document)
        if (
            loan?.status == LoanStatus.DRAFT &&
            isSignedAgreement &&
            isLoanAgreementRequired(loan)
        ) {
            val hasAnotherSigned = loanDocumentRepository.existsByLoanIdAndDocumentTypeInAndTenantId(
                loan.id!!,
                listOf(LoanDocumentType.SIGNED_AGREEMENT, LoanDocumentType.AGREEMENT),
                tenantId,
            )
            loan.documentState = if (hasAnotherSigned) "SIGNED" else "PENDING"
            loanRepository.save(loan)
        }
    }

    private fun isLoanAgreementRequired(loan: com.credilink.entity.Loan): Boolean {
        val portfolioId = loan.portfolio?.id ?: return false
        val template = portfolioDocumentTemplateRepository.findByPortfolioIdAndDocumentType(portfolioId, "LOAN_AGREEMENT")
        return template?.handlingMode != null && template.handlingMode != "DISABLED"
    }
}
