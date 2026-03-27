package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.iam.AuthContext
import com.credilink.service.DocumentService
import com.credilink.service.StaffPermissionService
import org.springframework.core.io.Resource
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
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
    // ── KYC Documents ──────────────────────────────────────────────────

    @PostMapping("/kyc/{lenderId}")
    fun uploadKycDocument(
        @PathVariable lenderId: UUID,
        @RequestParam file: MultipartFile,
        @RequestParam documentType: String
    ): ResponseEntity<ApiResponse<KycDocumentResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "Upload Documents")
        val result = documentService.uploadKycDocument(
            lenderId = lenderId,
            tenantId = auth.tenantId,
            userId = auth.userId,
            file = file,
            documentType = documentType
        )
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = result, message = "KYC document uploaded successfully", status = 201)
        )
    }

    @GetMapping("/kyc/{lenderId}")
    fun getKycDocuments(
        @PathVariable lenderId: UUID
    ): ResponseEntity<ApiResponse<List<KycDocumentResponse>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "View Documents")
        val documents = documentService.getKycDocuments(lenderId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = documents, message = "Success", status = 200)
        )
    }

    @GetMapping("/kyc/{lenderId}/{documentId}/download")
    fun downloadKycDocument(
        @PathVariable lenderId: UUID,
        @PathVariable documentId: UUID
    ): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "View Documents")
        val (resource, document) = documentService.downloadKycDocument(lenderId, documentId, auth.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(document.mimeType ?: "application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${document.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/kyc/{documentId}")
    fun deleteKycDocument(
        @PathVariable documentId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"lenders", "Upload Documents")
        documentService.deleteKycDocument(documentId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "KYC document deleted successfully", status = 200)
        )
    }

    // ── Loan Documents ─────────────────────────────────────────────────

    @PostMapping("/loan/{loanId}")
    fun uploadLoanDocument(
        @PathVariable loanId: UUID,
        @RequestParam file: MultipartFile,
        @RequestParam documentType: String
    ): ResponseEntity<ApiResponse<LoanDocumentResponse>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"loans", "Upload Documents")
        val result = documentService.uploadLoanDocument(
            loanId = loanId,
            tenantId = auth.tenantId,
            userId = auth.userId,
            file = file,
            documentType = documentType
        )
        return ResponseEntity.status(HttpStatus.CREATED).body(
            ApiResponse(data = result, message = "Loan document uploaded successfully", status = 201)
        )
    }

    @GetMapping("/loan/{loanId}")
    fun getLoanDocuments(
        @PathVariable loanId: UUID
    ): ResponseEntity<ApiResponse<List<LoanDocumentResponse>>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"loans", "View Documents")
        val documents = documentService.getLoanDocuments(loanId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = documents, message = "Success", status = 200)
        )
    }

    @GetMapping("/loan/{loanId}/{documentId}/download")
    fun downloadLoanDocument(
        @PathVariable loanId: UUID,
        @PathVariable documentId: UUID
    ): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"loans", "View Documents")
        val (resource, document) = documentService.downloadLoanDocument(loanId, documentId, auth.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${document.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/loan/{documentId}")
    fun deleteLoanDocument(
        @PathVariable documentId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        staffPermissionService.requireAccess(auth,"loans", "Delete Documents")
        documentService.deleteLoanDocument(documentId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Loan document deleted successfully", status = 200)
        )
    }
}
