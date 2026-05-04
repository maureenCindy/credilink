package com.credilink.dto.response

data class KycDocumentResponse(
    val id: String,
    val lenderId: String,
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
    val uploadedBy: String,
    // Resolved display name of the uploader. Populated by the service via a single batch user
    // lookup keyed by uploadedBy (UUID). Null when the user has been deleted or the join fails.
    val uploadedByName: String? = null,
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
