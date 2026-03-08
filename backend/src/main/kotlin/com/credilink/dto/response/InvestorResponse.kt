package com.credilink.dto.response

data class InvestorResponse(
    val id: String,
    val investorCode: String,
    val surname: String,
    val firstName: String,
    val nationalId: String?,
    val nationality: String?,
    val dateOfBirth: String?,
    val email: String,
    val phone: String,
    val physicalAddress: String?,
    val preferredCurrency: String,
    val preferredChannel: String,
    val bankName: String?,
    val bankBranchCode: String?,
    val taxId: String?,
    val isActive: Boolean,
    val createdAt: String
)

data class NextOfKinResponse(
    val id: String,
    val fullName: String,
    val relationship: String,
    val phone: String,
    val email: String?,
    val physicalAddress: String?
)
