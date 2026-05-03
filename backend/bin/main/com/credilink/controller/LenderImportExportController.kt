package com.credilink.controller

import com.credilink.config.LenderFieldAccessConfig
import com.credilink.dto.request.ExportRequest
import com.credilink.dto.response.*
import com.credilink.enums.Role
import com.credilink.iam.AuthContext
import com.credilink.service.LenderExportService
import com.credilink.service.LenderImportService
import jakarta.validation.Valid
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.*
import org.springframework.web.multipart.MultipartFile

@RestController
@RequestMapping("/api/v1/lenders/io")
class LenderImportExportController(
    private val exportService: LenderExportService,
    private val importService: LenderImportService,
    private val fieldAccessConfig: LenderFieldAccessConfig
) {

    @GetMapping("/sections")
    fun getAllowedSections(): ResponseEntity<ApiResponse<AllowedSectionsResponse>> {
        val auth = AuthContext.current()
        val role = Role.valueOf(auth.role)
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
    fun exportLenders(
        @Valid @RequestBody request: ExportRequest
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        val role = Role.valueOf(auth.role)

        val (bytes, contentType, extension) = when (request.format.uppercase()) {
            "XLSX" -> {
                val data = exportService.exportXlsx(
                    tenantId = auth.tenantId,
                    userId = auth.userId,
                    role = role,
                    sections = request.sections,
                    status = request.filters?.status,
                    search = request.filters?.search,
                )
                Triple(
                    data,
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    "xlsx"
                )
            }
            else -> {
                val data = exportService.exportCsv(
                    tenantId = auth.tenantId,
                    userId = auth.userId,
                    role = role,
                    sections = request.sections,
                    status = request.filters?.status,
                    search = request.filters?.search,
                )
                Triple(data, "text/csv", "csv")
            }
        }

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=lenders_export.$extension")
            .contentType(MediaType.parseMediaType(contentType))
            .body(bytes)
    }

    @GetMapping("/import/template")
    fun downloadTemplate(
        @RequestParam(defaultValue = "CSV") format: String
    ): ResponseEntity<ByteArray> {
        val auth = AuthContext.current()
        val role = Role.valueOf(auth.role)
        val bytes = importService.generateTemplate(role, format)

        val (contentType, extension) = when (format.uppercase()) {
            "XLSX" -> Pair("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "xlsx")
            else -> Pair("text/csv", "csv")
        }

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=lenders_import_template.$extension")
            .contentType(MediaType.parseMediaType(contentType))
            .body(bytes)
    }

    @PostMapping("/import")
    fun importLenders(
        @RequestParam("file") file: MultipartFile
    ): ResponseEntity<ApiResponse<ImportResultResponse>> {
        // Bulk imports get a higher cap (CSV/XLSX is text-dense, 20 MB covers tens of
        // thousands of rows). The service consumes an InputStream so the check has to live
        // here at the controller while we still hold the MultipartFile.
        com.credilink.util.assertFileWithinSizeLimit(file, com.credilink.util.MAX_BULK_IMPORT_BYTES)

        val auth = AuthContext.current()
        val role = Role.valueOf(auth.role)

        val format = when {
            file.originalFilename?.endsWith(".xlsx") == true -> "XLSX"
            else -> "CSV"
        }

        val result = importService.importFromFile(
            tenantId = auth.tenantId,
            userId = auth.userId,
            role = role,
            inputStream = file.inputStream,
            format = format
        )

        val message = if (result.errorCount > 0) {
            "${result.successCount} imported, ${result.errorCount} row(s) had errors"
        } else {
            "${result.successCount} lender(s) imported successfully"
        }

        return ResponseEntity.ok(
            ApiResponse(data = result, message = message, status = 200)
        )
    }
}
