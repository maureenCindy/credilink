package com.credilink.controller

import com.credilink.config.InvestorFieldAccessConfig
import com.credilink.dto.request.ExportRequest
import com.credilink.dto.response.*
import com.credilink.enums.Role
import com.credilink.security.CustomUserDetails
import com.credilink.service.InvestorExportService
import com.credilink.service.InvestorImportService
import jakarta.validation.Valid
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile

@RestController
@RequestMapping("/api/v1/investors/io")
class InvestorImportExportController(
    private val exportService: InvestorExportService,
    private val importService: InvestorImportService,
    private val fieldAccessConfig: InvestorFieldAccessConfig
) {

    @GetMapping("/sections")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun getAllowedSections(
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<AllowedSectionsResponse>> {
        val role = Role.valueOf(user.role)
        val allowedSections = fieldAccessConfig.getAllowedSections(role)

        val sections = allowedSections.map { section ->
            val fields = fieldAccessConfig.getFieldsForSections(setOf(section))
            SectionInfo(
                key = section,
                label = fieldAccessConfig.getSectionLabel(section),
                fields = fields.map { FieldInfo(it.fieldName, it.columnHeader, it.required) }
            )
        }

        return ResponseEntity.ok(
            ApiResponse(
                data = AllowedSectionsResponse(sections),
                message = "Success",
                status = 200
            )
        )
    }

    @PostMapping("/export")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER', 'FINANCE')")
    fun exportInvestors(
        @Valid @RequestBody request: ExportRequest,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ByteArray> {
        val role = Role.valueOf(user.role)

        val (bytes, contentType, extension) = when (request.format.uppercase()) {
            "XLSX" -> {
                val data = exportService.exportXlsx(
                    tenantId = user.tenantId,
                    userId = user.id,
                    role = role,
                    sections = request.sections,
                    status = request.filters?.status,
                    search = request.filters?.search,
                    nationality = request.filters?.nationality
                )
                Triple(
                    data,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "xlsx"
                )
            }
            else -> {
                val data = exportService.exportCsv(
                    tenantId = user.tenantId,
                    userId = user.id,
                    role = role,
                    sections = request.sections,
                    status = request.filters?.status,
                    search = request.filters?.search,
                    nationality = request.filters?.nationality
                )
                Triple(data, "text/csv", "csv")
            }
        }

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=investors_export.$extension")
            .contentType(MediaType.parseMediaType(contentType))
            .body(bytes)
    }

    @GetMapping("/import/template")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun downloadTemplate(
        @RequestParam(defaultValue = "CSV") format: String,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ByteArray> {
        val role = Role.valueOf(user.role)
        val bytes = importService.generateTemplate(role, format)

        val (contentType, extension) = when (format.uppercase()) {
            "XLSX" -> Pair("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx")
            else -> Pair("text/csv", "csv")
        }

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=investors_import_template.$extension")
            .contentType(MediaType.parseMediaType(contentType))
            .body(bytes)
    }

    @PostMapping("/import")
    @PreAuthorize("hasAnyRole('OWNER', 'ADMIN', 'LOAN_OFFICER')")
    fun importInvestors(
        @RequestParam("file") file: MultipartFile,
        @AuthenticationPrincipal user: CustomUserDetails
    ): ResponseEntity<ApiResponse<ImportResultResponse>> {
        val role = Role.valueOf(user.role)

        val format = when {
            file.originalFilename?.endsWith(".xlsx") == true -> "XLSX"
            else -> "CSV"
        }

        val result = importService.importFromFile(
            tenantId = user.tenantId,
            userId = user.id,
            role = role,
            inputStream = file.inputStream,
            format = format
        )

        val message = if (result.errorCount > 0) {
            "${result.successCount} imported, ${result.errorCount} row(s) had errors"
        } else {
            "${result.successCount} investor(s) imported successfully"
        }

        return ResponseEntity.ok(
            ApiResponse(data = result, message = message, status = 200)
        )
    }
}
