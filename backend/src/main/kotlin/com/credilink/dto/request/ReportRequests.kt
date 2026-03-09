package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank

data class GenerateReportRequest(
    @field:NotBlank(message = "Report type is required")
    val type: String,  // LOAN_PORTFOLIO, REPAYMENT_SUMMARY, PAYMENT_HISTORY, INVESTOR_SUMMARY

    @field:NotBlank(message = "Format is required")
    val format: String,  // CSV, XLSX, PDF

    val dateFrom: String? = null,
    val dateTo: String? = null,
    val currency: String? = null
)
