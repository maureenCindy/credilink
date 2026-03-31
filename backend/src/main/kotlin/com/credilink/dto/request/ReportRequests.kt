package com.credilink.dto.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class GenerateReportRequest(
    @field:NotBlank(message = "Report type is required")
    @field:Size(max = 50, message = "Report type must be at most 50 characters")
    val type: String,  // LOAN_PORTFOLIO, REPAYMENT_SUMMARY, PAYMENT_HISTORY, LENDER_SUMMARY

    @field:NotBlank(message = "Format is required")
    @field:Size(max = 10, message = "Format must be at most 10 characters")
    val format: String,  // CSV, XLSX, PDF

    @field:Size(max = 30, message = "Date from must be at most 30 characters")
    val dateFrom: String? = null,
    @field:Size(max = 30, message = "Date to must be at most 30 characters")
    val dateTo: String? = null,
    @field:Size(max = 10, message = "Currency must be at most 10 characters")
    val currency: String? = null,

    /** Optional field selection — only these columns are exported. Uses header names. */
    val fields: List<String>? = null
)
