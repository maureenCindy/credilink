package com.credilink.dto.request

import com.credilink.enums.InvestorStatus
import jakarta.validation.constraints.NotEmpty
import jakarta.validation.constraints.NotNull
import java.util.UUID

data class BatchUpdateStatusRequest(
    @field:NotEmpty
    val ids: List<UUID>,

    @field:NotNull
    val status: InvestorStatus,

    val remarks: String? = null
)
