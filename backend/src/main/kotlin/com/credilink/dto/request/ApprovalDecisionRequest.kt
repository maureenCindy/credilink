package com.credilink.dto.request

import jakarta.validation.constraints.Size

data class ApprovalDecisionRequest(
    @field:Size(max = 2000) val comment: String? = null,
)
