package com.credilink.dto.response

import com.credilink.entity.ReportJob

data class ReportTypesResponse(
    val reportTypes: List<ReportTypeInfo>,
    val allowedFormats: List<String>
)

data class ReportTypeInfo(
    val type: String,
    val label: String,
    val description: String
)

data class ReportJobResponse(
    val id: String,
    val reportType: String,
    val format: String,
    val status: String,
    val dateFrom: String?,
    val dateTo: String?,
    val fileName: String?,
    val fileSize: Long?,
    val rowCount: Int?,
    val errorMessage: String?,
    val queuedAt: String,
    val startedAt: String?,
    val completedAt: String?
)

fun com.credilink.entity.ReportJob.toResponse() = ReportJobResponse(
    id = id.toString(),
    reportType = reportType ?: "",
    format = format ?: "",
    status = status,
    dateFrom = dateFrom,
    dateTo = dateTo,
    fileName = fileName,
    fileSize = fileSize,
    rowCount = rowCount,
    errorMessage = errorMessage,
    queuedAt = queuedAt.toString(),
    startedAt = startedAt?.toString(),
    completedAt = completedAt?.toString()
)
