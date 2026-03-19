package com.credilink.dto.request

import com.credilink.enums.InvestorStatus
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.util.UUID

data class BatchUpdateStatusRequest(
    @field:NotEmpty
    val ids: List<UUID>,

    @field:NotNull
    val status: InvestorStatus,

    @field:Size(max = 2000, message = "Remarks must be at most 2000 characters")
    val remarks: String? = null
)
