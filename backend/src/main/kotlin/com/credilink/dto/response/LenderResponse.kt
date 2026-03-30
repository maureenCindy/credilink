package com.credilink.dto.response

data class LenderResponse(
    val id: String,
    val lenderCode: String,
    val lenderType: String,
    val surname: String,
    val firstName: String,
    val companyName: String?,
    val idNumber: String?,
    val email: String?,
    val phone: String?,
    val address: String?,
    val preferredCurrency: String?,
    val notificationChannel: String?,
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
