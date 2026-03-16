package com.credilink.dto.response

data class KycDocumentResponse(
    val id: String,
    val investorId: String,
    val documentType: String,
    val fileName: String,
    val fileSize: Long?,
    val mimeType: String?,
    val uploadedAt: String,
    val uploadedBy: String
)

data class LoanDocumentResponse(
    val id: String,
    val loanId: String,
    val documentType: String,
    val fileName: String,
    val uploadedAt: String,
    val uploadedBy: String
)

data class TaskAttachmentResponse(
    val id: String,
    val taskId: String,
    val fileName: String,
    val fileSize: Long,
    val mimeType: String?,
    val uploadedAt: String,
    val uploadedBy: String,
    val uploadedByName: String? = null
)
