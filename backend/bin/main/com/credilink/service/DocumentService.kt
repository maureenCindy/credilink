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
    private val portfolioDocumentTemplateRepository: PortfolioDocumentTemplateRepository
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

        return kycDocumentRepository.findByLenderId(lenderId).map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun downloadKycDocument(lenderId: UUID, documentId: UUID, tenantId: UUID): Pair<Resource, KycDocument> {
        lenderRepository.findByIdAndTenantId(lenderId, tenantId)
            ?: throw ResourceNotFoundException("Lender not found")

        val document = kycDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("KYC document not found") }

        if (document.lender?.id != lenderId) {
            throw ResourceNotFoundException("KYC document not found for this lender")
        }

        val resource = fileStorageService.loadAsResource(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        return Pair(resource, document)
    }

    @Transactional
    fun deleteKycDocument(documentId: UUID, tenantId: UUID) {
        val document = kycDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("KYC document not found") }

        if (document.tenantId != tenantId) {
            throw ResourceNotFoundException("KYC document not found")
        }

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

        return loanDocumentRepository.findByLoanId(loanId).map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun downloadLoanDocument(loanId: UUID, documentId: UUID, tenantId: UUID): Pair<Resource, LoanDocument> {
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val document = loanDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("Loan document not found") }

        if (document.loan?.id != loanId) {
            throw ResourceNotFoundException("Loan document not found for this loan")
        }

        val resource = fileStorageService.loadAsResource(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        return Pair(resource, document)
    }

    @Transactional
    fun deleteLoanDocument(documentId: UUID, tenantId: UUID) {
        val document = loanDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("Loan document not found") }

        if (document.tenantId != tenantId) {
            throw ResourceNotFoundException("Loan document not found")
        }

        fileStorageService.delete(document.filePath ?: throw IllegalStateException("Document filePath must not be null"))
        loanDocumentRepository.delete(document)
        val loan = document.loan
        if (
            loan?.status == LoanStatus.DRAFT &&
            (document.documentType == LoanDocumentType.SIGNED_AGREEMENT || document.documentType == LoanDocumentType.AGREEMENT) &&
            isLoanAgreementRequired(loan)
        ) {
            val hasAnotherSigned = loanDocumentRepository.existsByLoanIdAndDocumentTypeIn(
                loan.id!!,
                listOf(LoanDocumentType.SIGNED_AGREEMENT, LoanDocumentType.AGREEMENT)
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
