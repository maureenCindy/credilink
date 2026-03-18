package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.exception.ForbiddenException
import com.credilink.security.CustomUserDetails
import com.credilink.service.DocumentService
import com.credilink.service.StaffPermissionService
import org.springframework.core.io.Resource
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/documents")
@PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
class DocumentController(
    private val documentService: DocumentService,
    private val staffPermissionService: StaffPermissionService
) {
    private fun requireAccess(user: CustomUserDetails, entity: String, action: String) {
        if (!staffPermissionService.hasAccess(user.id, user.tenantId, user.role, entity, action)) {
            throw ForbiddenException("You do not have permission to perform this action")
        }
    }

    /**
     * Loan documents may contain investor details, so access requires full investor visibility.
     */
    private fun requireFullInvestorVisibility(user: CustomUserDetails) {
        if (user.role == "OWNER") return
        val shaper = staffPermissionService.getResponseShaper(user.id, user.tenantId, user.role)
        if (!shaper.canSee("investors", "full")) {
            throw ForbiddenException("Access to loan documents requires full investor visibility")
        }
    }

    // ── KYC Documents ──────────────────────────────────────────────────

    @PostMapping("/kyc/{investorId}")
    fun uploadKycDocument(
        @PathVariable investorId: UUID,
        @RequestParam file: MultipartFile,
        @RequestParam documentType: String,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<KycDocumentResponse>> {
        requireAccess(user, "investors", "Upload Documents")
        val result = documentService.uploadKycDocument(
            investorId = investorId,
            tenantId = user.tenantId,
            userId = user.id,
            file = file,
            documentType = documentType
        )
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = result, message = "KYC document uploaded successfully", status = 201)
        )
    }

    @GetMapping("/kyc/{investorId}")
    fun getKycDocuments(
        @PathVariable investorId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<KycDocumentResponse>>> {
        requireAccess(user, "investors", "View Documents")
        val documents = documentService.getKycDocuments(investorId, user.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = documents, message = "Success", status = 200)
        )
    }

    @GetMapping("/kyc/{investorId}/{documentId}/download")
    fun downloadKycDocument(
        @PathVariable investorId: UUID,
        @PathVariable documentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<Resource> {
        requireAccess(user, "investors", "View Documents")
        val (resource, document) = documentService.downloadKycDocument(investorId, documentId, user.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(document.mimeType ?: "application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${document.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/kyc/{documentId}")
    fun deleteKycDocument(
        @PathVariable documentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        requireAccess(user, "investors", "Upload Documents")
        documentService.deleteKycDocument(documentId, user.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "KYC document deleted successfully", status = 200)
        )
    }

    // ── Loan Documents ─────────────────────────────────────────────────

    @PostMapping("/loan/{loanId}")
    fun uploadLoanDocument(
        @PathVariable loanId: UUID,
        @RequestParam file: MultipartFile,
        @RequestParam documentType: String,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<LoanDocumentResponse>> {
        requireAccess(user, "loans", "Upload Documents")
        requireFullInvestorVisibility(user)
        val result = documentService.uploadLoanDocument(
            loanId = loanId,
            tenantId = user.tenantId,
            userId = user.id,
            file = file,
            documentType = documentType
        )
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = result, message = "Loan document uploaded successfully", status = 201)
        )
    }

    @GetMapping("/loan/{loanId}")
    fun getLoanDocuments(
        @PathVariable loanId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<List<LoanDocumentResponse>>> {
        requireAccess(user, "loans", "View Documents")
        requireFullInvestorVisibility(user)
        val documents = documentService.getLoanDocuments(loanId, user.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = documents, message = "Success", status = 200)
        )
    }

    @GetMapping("/loan/{loanId}/{documentId}/download")
    fun downloadLoanDocument(
        @PathVariable loanId: UUID,
        @PathVariable documentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<Resource> {
        requireAccess(user, "loans", "View Documents")
        requireFullInvestorVisibility(user)
        val (resource, document) = documentService.downloadLoanDocument(loanId, documentId, user.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${document.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/loan/{documentId}")
    fun deleteLoanDocument(
        @PathVariable documentId: UUID,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<Nothing>> {
        requireAccess(user, "loans", "Delete Documents")
        requireFullInvestorVisibility(user)
        documentService.deleteLoanDocument(documentId, user.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Loan document deleted successfully", status = 200)
        )
    }
}
