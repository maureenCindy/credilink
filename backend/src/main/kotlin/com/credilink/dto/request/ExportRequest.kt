package com.credilink.dto.request

import com.credilink.enums.DataSection
import com.credilink.enums.InvestorStatus
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.Size

data class ExportRequest(
    @field:NotEmpty
    val sections: Set<DataSection>,
    @field:Size(max = 10, message = "Format must be at most 10 characters")
    val format: String = "CSV",
    val filters: ExportFilters? = null
)

data class ExportFilters(
    val status: InvestorStatus? = null,
    @field:Size(max = 500, message = "Search must be at most 500 characters")
    val search: String? = null,
)
