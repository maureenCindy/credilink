package com.credilink.dto.response

import com.credilink.enums.DataSection

data class AllowedSectionsResponse(
    val sections: List<SectionInfo>
)

data class SectionInfo(
    val key: DataSection,
    val label: String,
    val fields: List<FieldInfo>
)

data class FieldInfo(
    val name: String,
    val header: String,
    val required: Boolean
)

data class ImportResultResponse(
    val totalRows: Int,
    val successCount: Int,
    val errorCount: Int,
    val errors: List<ImportRowError>
)

data class ImportRowError(
    val row: Int,
    val field: String?,
    val message: String
)
