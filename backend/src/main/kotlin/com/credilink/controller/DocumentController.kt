package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.iam.AuthContext
import com.credilink.service.DocumentService
import dev.mpofusindie.iam.security.RequiresPermission
import org.springframework.core.io.Resource
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/documents")
class DocumentController(
    private val documentService: DocumentService
) {
    // ── KYC Documents ──────────────────────────────────────────────────

    @PostMapping("/kyc/{lenderId}")
    @RequiresPermission(resource = "lenders", action = "update")
    fun uploadKycDocument(
        @PathVariable lenderId: UUID,
        @RequestParam file: MultipartFile,
        @RequestParam documentType: String
    ): ResponseEntity<ApiResponse<KycDocumentResponse>> {
        val auth = AuthContext.current()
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
    @RequiresPermission(resource = "lenders", action = "read")
    fun getKycDocuments(
        @PathVariable lenderId: UUID
    ): ResponseEntity<ApiResponse<List<KycDocumentResponse>>> {
        val auth = AuthContext.current()
        val documents = documentService.getKycDocuments(lenderId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = documents, message = "Success", status = 200)
        )
    }

    @GetMapping("/kyc/{lenderId}/{documentId}/download")
    @RequiresPermission(resource = "lenders", action = "read")
    fun downloadKycDocument(
        @PathVariable lenderId: UUID,
        @PathVariable documentId: UUID
    ): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        val (resource, document) = documentService.downloadKycDocument(lenderId, documentId, auth.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(document.mimeType ?: "application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${document.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/kyc/{documentId}")
    @RequiresPermission(resource = "lenders", action = "update")
    fun deleteKycDocument(
        @PathVariable documentId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        documentService.deleteKycDocument(documentId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "KYC document deleted successfully", status = 200)
        )
    }

    // ── Loan Documents ─────────────────────────────────────────────────

    @PostMapping("/loan/{loanId}")
    @RequiresPermission(resource = "loans", action = "update")
    fun uploadLoanDocument(
        @PathVariable loanId: UUID,
        @RequestParam file: MultipartFile,
        @RequestParam documentType: String
    ): ResponseEntity<ApiResponse<LoanDocumentResponse>> {
        val auth = AuthContext.current()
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
    @RequiresPermission(resource = "loans", action = "read")
    fun getLoanDocuments(
        @PathVariable loanId: UUID
    ): ResponseEntity<ApiResponse<List<LoanDocumentResponse>>> {
        val auth = AuthContext.current()
        val documents = documentService.getLoanDocuments(loanId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = documents, message = "Success", status = 200)
        )
    }

    @GetMapping("/loan/{loanId}/{documentId}/download")
    @RequiresPermission(resource = "loans", action = "read")
    fun downloadLoanDocument(
        @PathVariable loanId: UUID,
        @PathVariable documentId: UUID
    ): ResponseEntity<Resource> {
        val auth = AuthContext.current()
        val (resource, document) = documentService.downloadLoanDocument(loanId, documentId, auth.tenantId)
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType("application/octet-stream"))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"${document.fileName}\"")
            .body(resource)
    }

    @DeleteMapping("/loan/{documentId}")
    @RequiresPermission(resource = "loans", action = "update")
    fun deleteLoanDocument(
        @PathVariable documentId: UUID
    ): ResponseEntity<ApiResponse<Nothing>> {
        val auth = AuthContext.current()
        documentService.deleteLoanDocument(documentId, auth.tenantId)
        return ResponseEntity.ok(
            ApiResponse(data = null, message = "Loan document deleted successfully", status = 200)
        )
    }
}
