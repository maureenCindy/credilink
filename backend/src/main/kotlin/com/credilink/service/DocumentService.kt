package com.credilink.service

import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.entity.KycDocument
import com.credilink.entity.LoanDocument
import com.credilink.enums.KycDocumentType
import com.credilink.enums.LoanDocumentType
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.InvestorRepository
import com.credilink.repository.KycDocumentRepository
import com.credilink.repository.LoanDocumentRepository
import com.credilink.repository.LoanRepository
import org.springframework.core.io.Resource
import org.springframework.core.io.UrlResource
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.nio.file.Paths
import java.time.Instant
import java.util.UUID

@Service
class DocumentService(
    private val fileStorageService: FileStorageService,
    private val kycDocumentRepository: KycDocumentRepository,
    private val loanDocumentRepository: LoanDocumentRepository,
    private val investorRepository: InvestorRepository,
    private val loanRepository: LoanRepository
) {

    @Transactional
    fun uploadKycDocument(
        investorId: UUID,
        tenantId: UUID,
        userId: UUID,
        file: MultipartFile,
        documentType: String
    ): KycDocumentResponse {
        val investor = investorRepository.findByIdAndTenantId(investorId, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")

        val type = try {
            KycDocumentType.valueOf(documentType)
        } catch (e: IllegalArgumentException) {
            throw BadRequestException("Invalid KYC document type: $documentType")
        }

        val filePath = fileStorageService.store(file, tenantId, "kyc/$investorId")

        val document = KycDocument().apply {
            this.investor = investor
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
    fun getKycDocuments(investorId: UUID, tenantId: UUID): List<KycDocumentResponse> {
        investorRepository.findByIdAndTenantId(investorId, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")

        return kycDocumentRepository.findByInvestorId(investorId).map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun downloadKycDocument(investorId: UUID, documentId: UUID, tenantId: UUID): Pair<Resource, KycDocument> {
        investorRepository.findByIdAndTenantId(investorId, tenantId)
            ?: throw ResourceNotFoundException("Investor not found")

        val document = kycDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("KYC document not found") }

        if (document.investor?.id != investorId) {
            throw ResourceNotFoundException("KYC document not found for this investor")
        }

        val path = Paths.get(document.filePath!!)
        val resource = UrlResource(path.toUri())

        if (!resource.exists() || !resource.isReadable) {
            throw ResourceNotFoundException("File not found on disk")
        }

        return Pair(resource, document)
    }

    @Transactional
    fun deleteKycDocument(documentId: UUID, tenantId: UUID) {
        val document = kycDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("KYC document not found") }

        if (document.tenantId != tenantId) {
            throw ResourceNotFoundException("KYC document not found")
        }

        fileStorageService.delete(document.filePath!!)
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

        return loanDocumentRepository.save(document).toResponse()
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

        val path = Paths.get(document.filePath!!)
        val resource = UrlResource(path.toUri())

        if (!resource.exists() || !resource.isReadable) {
            throw ResourceNotFoundException("File not found on disk")
        }

        return Pair(resource, document)
    }

    @Transactional
    fun deleteLoanDocument(documentId: UUID, tenantId: UUID) {
        val document = loanDocumentRepository.findById(documentId)
            .orElseThrow { ResourceNotFoundException("Loan document not found") }

        if (document.tenantId != tenantId) {
            throw ResourceNotFoundException("Loan document not found")
        }

        fileStorageService.delete(document.filePath!!)
        loanDocumentRepository.delete(document)
    }
}
