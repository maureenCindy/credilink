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
    val preferredCurrencies: List<String>,
    val preferredChannels: List<String>,
    val bankName: String?,
    val bankAccountNumber: String?,
    val bankBranchCode: String?,
    val taxId: String?,
    val status: String,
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
