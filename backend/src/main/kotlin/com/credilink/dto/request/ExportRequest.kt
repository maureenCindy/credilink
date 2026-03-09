package com.credilink.dto.request

import com.credilink.enums.DataSection
import com.credilink.enums.InvestorStatus
import jakarta.validation.constraints.NotEmpty

data class ExportRequest(
    @field:NotEmpty
    val sections: Set<DataSection>,
    val format: String = "CSV",
    val filters: ExportFilters? = null
)

data class ExportFilters(
    val status: InvestorStatus? = null,
    val search: String? = null,
    val nationality: String? = null
)
