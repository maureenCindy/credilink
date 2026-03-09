package com.credilink.service

import com.credilink.config.FieldDefinition
import com.credilink.config.InvestorFieldAccessConfig
import com.credilink.dto.response.ImportResultResponse
import com.credilink.dto.response.ImportRowError
import com.credilink.entity.Investor
import com.credilink.enums.*
import com.credilink.repository.InvestorRepository
import com.credilink.util.InvestorCodeGenerator
import com.opencsv.CSVReader
import org.apache.poi.xssf.usermodel.XSSFWorkbook
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.io.InputStream
import java.io.InputStreamReader
import java.time.LocalDate
import java.time.format.DateTimeParseException
import java.util.UUID

@Service
class InvestorImportService(
    private val investorRepository: InvestorRepository,
    private val fieldAccessConfig: InvestorFieldAccessConfig,
    private val auditService: AuditService
) {

    fun generateTemplate(role: Role, format: String): ByteArray {
        val allowed = fieldAccessConfig.getAllowedSections(role)
        // For import templates, exclude STATUS section (read-only)
        val importSections = allowed - DataSection.STATUS
        val fields = fieldAccessConfig.getFieldsForSections(importSections)
            .filter { it.fieldName != "investorCode" } // auto-generated

        return when (format.uppercase()) {
            "XLSX" -> generateXlsxTemplate(fields)
            else -> generateCsvTemplate(fields)
        }
    }

    private fun generateCsvTemplate(fields: List<FieldDefinition>): ByteArray {
        val header = fields.joinToString(",") { "\"${it.columnHeader}\"" }
        return header.toByteArray(Charsets.UTF_8)
    }

    private fun generateXlsxTemplate(fields: List<FieldDefinition>): ByteArray {
        val workbook = XSSFWorkbook()
        val sheet = workbook.createSheet("Import Template")

        val headerStyle = workbook.createCellStyle().apply {
            val font = workbook.createFont()
            font.bold = true
            setFont(font)
        }

        val headerRow = sheet.createRow(0)
        fields.forEachIndexed { index, field ->
            val cell = headerRow.createCell(index)
            cell.setCellValue(if (field.required) "${field.columnHeader} *" else field.columnHeader)
            cell.cellStyle = headerStyle
        }

        fields.indices.forEach { sheet.autoSizeColumn(it) }

        val out = java.io.ByteArrayOutputStream()
        workbook.write(out)
        workbook.close()
        return out.toByteArray()
    }

    @Transactional
    fun importFromFile(
        tenantId: UUID,
        userId: UUID,
        role: Role,
        inputStream: InputStream,
        format: String
    ): ImportResultResponse {
        val allowed = fieldAccessConfig.getAllowedSections(role)
        val importSections = allowed - DataSection.STATUS
        val allowedFields = fieldAccessConfig.getFieldsForSections(importSections)
            .filter { it.fieldName != "investorCode" }

        val rows: List<Map<String, String>> = when (format.uppercase()) {
            "XLSX" -> parseXlsx(inputStream)
            else -> parseCsv(inputStream)
        }

        if (rows.isEmpty()) {
            return ImportResultResponse(0, 0, 0, emptyList())
        }

        // Validate headers — reject forbidden columns
        val allowedHeaders = allowedFields.map { it.columnHeader.lowercase().replace(" *", "") }.toSet()
        val headerToField = allowedFields.associateBy { it.columnHeader.lowercase().replace(" *", "") }

        val errors = mutableListOf<ImportRowError>()
        val validInvestors = mutableListOf<Investor>()

        // Check for emails already in DB
        val existingEmails = investorRepository.findAll(
            com.credilink.specification.InvestorSearchSpecification(tenantId, null, null, null).toSpec()
        ).mapNotNull { it.email?.lowercase() }.toSet()

        val seenEmails = mutableSetOf<String>()

        rows.forEachIndexed { index, row ->
            val rowNum = index + 2 // 1-indexed, +1 for header
            val rowErrors = mutableListOf<ImportRowError>()

            // Check for forbidden columns in this row
            val rowHeaders = row.keys.map { it.lowercase() }
            val forbidden = rowHeaders.filter { it !in allowedHeaders }
            if (forbidden.isNotEmpty()) {
                rowErrors.add(ImportRowError(rowNum, null, "Forbidden columns: ${forbidden.joinToString()}"))
            }

            // Map headers to field names
            val fieldValues = mutableMapOf<String, String>()
            row.forEach { (header, value) ->
                val field = headerToField[header.lowercase()]
                if (field != null) {
                    fieldValues[field.fieldName] = value.trim()
                }
            }

            // Required field validation
            val requiredFields = allowedFields.filter { it.required }
            requiredFields.forEach { field ->
                val value = fieldValues[field.fieldName]
                if (value.isNullOrBlank()) {
                    rowErrors.add(ImportRowError(rowNum, field.columnHeader, "${field.columnHeader} is required"))
                }
            }

            // Email validation
            val email = fieldValues["email"]
            if (!email.isNullOrBlank()) {
                if (!email.contains("@")) {
                    rowErrors.add(ImportRowError(rowNum, "Email", "Invalid email format"))
                } else if (email.lowercase() in existingEmails) {
                    rowErrors.add(ImportRowError(rowNum, "Email", "Email already exists"))
                } else if (email.lowercase() in seenEmails) {
                    rowErrors.add(ImportRowError(rowNum, "Email", "Duplicate email in file"))
                } else {
                    seenEmails.add(email.lowercase())
                }
            }

            // Date of birth validation
            val dob = fieldValues["dateOfBirth"]
            if (!dob.isNullOrBlank()) {
                try {
                    LocalDate.parse(dob)
                } catch (e: DateTimeParseException) {
                    rowErrors.add(ImportRowError(rowNum, "Date of Birth", "Invalid date format (use YYYY-MM-DD)"))
                }
            }

            if (rowErrors.isNotEmpty()) {
                errors.addAll(rowErrors)
            } else {
                // Build investor entity
                val firstName = fieldValues["firstName"] ?: ""
                val surname = fieldValues["surname"] ?: ""

                var code = InvestorCodeGenerator.generate(firstName, surname)
                var counter = 1
                while (investorRepository.existsByInvestorCodeAndTenantId(code, tenantId)) {
                    code = "${code}${counter++}"
                }

                val investor = Investor().apply {
                    this.tenantId = tenantId
                    this.investorCode = code
                    this.surname = surname
                    this.firstName = firstName
                    this.nationalId = fieldValues["nationalId"]
                    this.nationality = fieldValues["nationality"]
                    this.dateOfBirth = fieldValues["dateOfBirth"]?.let { LocalDate.parse(it) }
                    this.email = fieldValues["email"]
                    this.phone = fieldValues["phone"]
                    this.physicalAddress = fieldValues["physicalAddress"]
                    this.bankName = fieldValues["bankName"]
                    this.bankAccountNumber = fieldValues["bankAccountNumber"]
                    this.bankBranchCode = fieldValues["bankBranchCode"]
                    this.taxId = fieldValues["taxId"]
                    this.preferredCurrencies = fieldValues["preferredCurrencies"] ?: "KES"
                    this.preferredChannels = fieldValues["preferredChannels"] ?: "EMAIL"
                    this.createdBy = userId
                }
                validInvestors.add(investor)
            }
        }

        if (validInvestors.isNotEmpty()) {
            investorRepository.saveAll(validInvestors)
        }

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.IMPORT,
            entityType = "Investor",
            description = "Imported investors — total: ${rows.size}, success: ${validInvestors.size}, errors: ${errors.size}"
        )

        return ImportResultResponse(
            totalRows = rows.size,
            successCount = validInvestors.size,
            errorCount = errors.groupBy { it.row }.size,
            errors = errors
        )
    }

    private fun parseCsv(inputStream: InputStream): List<Map<String, String>> {
        val reader = CSVReader(InputStreamReader(inputStream, Charsets.UTF_8))
        val allRows = reader.readAll()
        reader.close()

        if (allRows.isEmpty()) return emptyList()

        val headers = allRows[0].map { it.trim().replace(" *", "") }
        return allRows.drop(1).map { row ->
            headers.zip(row.map { it.trim() }).toMap()
        }
    }

    private fun parseXlsx(inputStream: InputStream): List<Map<String, String>> {
        val workbook = XSSFWorkbook(inputStream)
        val sheet = workbook.getSheetAt(0)
        val rows = mutableListOf<Map<String, String>>()

        val headerRow = sheet.getRow(0) ?: return emptyList()
        val headers = (0 until headerRow.lastCellNum).map {
            headerRow.getCell(it)?.stringCellValue?.trim()?.replace(" *", "") ?: ""
        }

        for (i in 1..sheet.lastRowNum) {
            val row = sheet.getRow(i) ?: continue
            val rowData = mutableMapOf<String, String>()
            headers.forEachIndexed { index, header ->
                if (header.isNotBlank()) {
                    val cell = row.getCell(index)
                    rowData[header] = cell?.toString()?.trim() ?: ""
                }
            }
            // Skip fully empty rows
            if (rowData.values.any { it.isNotBlank() }) {
                rows.add(rowData)
            }
        }
        workbook.close()
        return rows
    }
}
