package com.credilink.mapper

import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.dto.response.TaskAttachmentResponse
import com.credilink.entity.KycDocument
import com.credilink.entity.LoanDocument
import com.credilink.entity.TaskAttachment

fun KycDocument.toResponse() = KycDocumentResponse(
    id = id.toString(),
    lenderId = lender?.id.toString(),
    documentType = documentType!!.name,
    fileName = fileName!!,
    fileSize = fileSize,
    mimeType = mimeType,
    uploadedAt = uploadedAt.toString(),
    uploadedBy = uploadedBy.toString()
)

fun LoanDocument.toResponse(uploadedByName: String? = null) = LoanDocumentResponse(
    id = id.toString(),
    loanId = loan?.id.toString(),
    documentType = documentType!!.name,
    fileName = fileName!!,
    uploadedAt = uploadedAt.toString(),
    uploadedBy = uploadedBy.toString(),
    uploadedByName = uploadedByName,
)

fun TaskAttachment.toResponse(
    uploadedByName: String? = null
) = TaskAttachmentResponse(
    id = id.toString(),
    taskId = taskId.toString(),
    fileName = fileName!!,
    fileSize = fileSize,
    mimeType = mimeType,
    uploadedAt = uploadedAt.toString(),
    uploadedBy = uploadedBy.toString(),
    uploadedByName = uploadedByName
)
