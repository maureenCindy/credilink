package com.credilink.dto.response

data class LoanProductResponse(
    val id: String,
    val name: String,
    val description: String?,
    // Interest config
    val interestMethod: String,
    val compoundingFrequency: String?,
    val rateType: String,
    val rateFrequency: String,
    // Repayment config
    val allowedPaymentFrequencies: List<String>,
    val defaultPaymentFrequency: String,
    val principalPaymentType: String,
    val interestPaymentTiming: String,
    val gracePeriodType: String,
    val gracePeriodDuration: Int,
    // Defaults & bounds
    val defaultRate: String?,
    val defaultTenor: Int?,
    val minPrincipal: String?,
    val maxPrincipal: String?,
    val minRate: String?,
    val maxRate: String?,
    val minTenor: Int?,
    val maxTenor: Int?,
    val currency: String?,
    val isActive: Boolean,
)
