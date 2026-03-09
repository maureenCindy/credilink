package com.credilink.controller

import com.credilink.dto.request.GenerateReportRequest
import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.ReportTypesResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.ReportService
import jakarta.validation.Valid
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*

@RestController
@RequestMapping("/api/v1/reports")
class ReportController(
    private val reportService: ReportService
) {

    @GetMapping("/types")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'FINANCE')")
    fun getReportTypes(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<ReportTypesResponse>> {
        val types = reportService.getReportTypes(user.tenantId)
        return ResponseEntity.ok(ApiResponse(data = types, message = "Success", status = 200))
    }

    @PostMapping("/generate")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'FINANCE')")
    fun generateReport(
        @Valid @RequestBody request: GenerateReportRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ByteArray> {
        val (bytes, contentType) = reportService.generateReport(user.tenantId, request, user.id)

        val extension = when (request.format.uppercase()) {
            "XLSX" -> "xlsx"
            "PDF" -> "pdf"
            else -> "csv"
        }
        val filename = "${request.type.lowercase()}_report.$extension"

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=$filename")
            .contentType(MediaType.parseMediaType(contentType))
            .body(bytes)
    }
}
