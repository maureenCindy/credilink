package com.credilink.dto.response

data class PlanUsageResponse(
    val tier: String,
    val currentPortfolios: Long,
    val maxPortfolios: Int,
    val currentLenders: Long,
    val maxLenders: Int,
    val currentLoans: Long,
    val maxLoans: Int,
    val activeLoans: Long,
    val currentUsers: Long,
    val maxUsers: Int
)
