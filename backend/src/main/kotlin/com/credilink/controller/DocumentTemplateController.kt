package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.service.DocumentTemplateResponse
import com.credilink.service.DocumentTemplateService
import com.credilink.service.UpdateHandlingModeRequest
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}/document-templates")
class DocumentTemplateController(
    private val documentTemplateService: DocumentTemplateService
) {

    @GetMapping
    fun getAll(@PathVariable portfolioId: UUID): ResponseEntity<ApiResponse<List<DocumentTemplateResponse>>> {
        val auth = AuthContext.current()
        val templates = documentTemplateService.getAll(portfolioId, auth.tenantId)
        return ResponseEntity.ok(ApiResponse(data = templates, message = "Success", status = 200))
    }

    @PatchMapping("/{documentType}/mode")
    fun updateMode(
        @PathVariable portfolioId: UUID,
        @PathVariable documentType: String,
        @RequestBody request: UpdateHandlingModeRequest
    ): ResponseEntity<ApiResponse<DocumentTemplateResponse>> {
        val auth = AuthContext.current()
        val template = documentTemplateService.updateHandlingMode(portfolioId, documentType, auth.tenantId, request.handlingMode)
        return ResponseEntity.ok(ApiResponse(data = template, message = "Mode updated", status = 200))
    }

    @PostMapping("/{documentType}/upload")
    fun uploadTemplate(
        @PathVariable portfolioId: UUID,
        @PathVariable documentType: String,
        @RequestParam("file") file: MultipartFile
    ): ResponseEntity<ApiResponse<DocumentTemplateResponse>> {
        val auth = AuthContext.current()
        val template = documentTemplateService.uploadTemplate(portfolioId, documentType, auth.tenantId, file)
        return ResponseEntity.ok(ApiResponse(data = template, message = "Template uploaded", status = 200))
    }
}
