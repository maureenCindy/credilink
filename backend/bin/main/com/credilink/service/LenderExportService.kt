package com.credilink.service

import com.credilink.config.LenderFieldAccessConfig
import com.credilink.enums.*
import com.credilink.repository.LenderRepository
import com.credilink.specification.LenderSearchSpecification
import com.opencsv.CSVWriter
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.springframework.data.domain.Pageable
import org.springframework.stereotype.Service
import java.io.ByteArrayOutputStream
import java.io.StringWriter
import java.util.UUID

@Service
class LenderExportService(
    private val lenderRepository: LenderRepository,
    private val fieldAccessConfig: LenderFieldAccessConfig,
    private val auditService: AuditService
) {

    fun exportCsv(
        tenantId: UUID,
        userId: UUID,
        role: Role,
        sections: Set<DataSection>,
        status: LenderStatus? = null,
        search: String? = null,
    ): ByteArray {
        fieldAccessConfig.validateRequestedSections(role, sections)
        val fields = fieldAccessConfig.getFieldsForSections(sections)

        val spec = LenderSearchSpecification(tenantId, search, status).toSpec()
        val lenders = lenderRepository.findAll(spec)

        val sw = StringWriter()
        val writer = CSVWriter(sw)

        // Header row
        writer.writeNext(fields.map { it.columnHeader }.toTypedArray())

        // Data rows
        lenders.forEach { lender ->
            val row = fields.map { fieldAccessConfig.getFieldValue(lender, it.fieldName) ?: "" }
            writer.writeNext(row.toTypedArray())
        }
        writer.close()

        val sectionNames = sections.joinToString(", ") { fieldAccessConfig.getSectionLabel(it) }
        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.EXPORT,
            entityType = "Lender",
            description = "Exported ${lenders.size} lender(s) — sections: $sectionNames, format: CSV"
        )

        return sw.toString().toByteArray(Charsets.UTF_8)
    }

    fun exportXlsx(
        tenantId: UUID,
        userId: UUID,
        role: Role,
        sections: Set<DataSection>,
        status: LenderStatus? = null,
        search: String? = null,
    ): ByteArray {
        fieldAccessConfig.validateRequestedSections(role, sections)
        val fields = fieldAccessConfig.getFieldsForSections(sections)

        val spec = LenderSearchSpecification(tenantId, search, status).toSpec()
        val lenders = lenderRepository.findAll(spec)

        val workbook = XSSFWorkbook()
        val sheet = workbook.createSheet("Lenders")

        // Header style
        val headerStyle = workbook.createCellStyle().apply {
            val font = workbook.createFont()
            font.bold = true
            setFont(font)
        }

        // Header row
        val headerRow = sheet.createRow(0)
        fields.forEachIndexed { index, field ->
            val cell = headerRow.createCell(index)
            cell.setCellValue(field.columnHeader)
            cell.cellStyle = headerStyle
        }

        // Data rows
        lenders.forEachIndexed { rowIndex, lender ->
            val row = sheet.createRow(rowIndex + 1)
            fields.forEachIndexed { colIndex, field ->
                row.createCell(colIndex).setCellValue(fieldAccessConfig.getFieldValue(lender, field.fieldName) ?: "")
            }
        }

        // Auto-size columns
        fields.indices.forEach { sheet.autoSizeColumn(it) }

        val sectionNames = sections.joinToString(", ") { fieldAccessConfig.getSectionLabel(it) }
        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.EXPORT,
            entityType = "Lender",
            description = "Exported ${lenders.size} lender(s) — sections: $sectionNames, format: XLSX"
        )

        val out = ByteArrayOutputStream()
        workbook.write(out)
        workbook.close()
        return out.toByteArray()
    }
}
