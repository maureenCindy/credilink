package com.credilink.dto.request

import jakarta.validation.constraints.NotEmpty
import java.util.UUID

data class BatchDeleteRequest(
    @field:NotEmpty
    val ids: List<UUID>
)
