package com.credilink.dto.response

data class PlanUsageResponse(
    val tier: String,
    val currentInvestors: Long,
    val maxInvestors: Int,
    val currentLoans: Long,
    val maxLoans: Int,
    val activeLoans: Long,
    val currentUsers: Long,
    val maxUsers: Int
)
