package com.credilink.dto.response

data class ReportTypesResponse(
    val reportTypes: List<ReportTypeInfo>,
    val allowedFormats: List<String>
)

data class ReportTypeInfo(
    val type: String,
    val label: String,
    val description: String
)
