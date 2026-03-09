package com.credilink.mapper

import com.credilink.dto.response.KycDocumentResponse
import com.credilink.dto.response.LoanDocumentResponse
import com.credilink.entity.KycDocument
import com.credilink.entity.LoanDocument

fun KycDocument.toResponse() = KycDocumentResponse(
    id = id.toString(),
    investorId = investor?.id.toString(),
    documentType = documentType!!.name,
    fileName = fileName!!,
    fileSize = fileSize,
    mimeType = mimeType,
    uploadedAt = uploadedAt.toString(),
    uploadedBy = uploadedBy.toString()
)

fun LoanDocument.toResponse() = LoanDocumentResponse(
    id = id.toString(),
    loanId = loan?.id.toString(),
    documentType = documentType!!.name,
    fileName = fileName!!,
    uploadedAt = uploadedAt.toString(),
    uploadedBy = uploadedBy.toString()
)
