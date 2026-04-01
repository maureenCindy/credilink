package com.credilink.dto.request

import jakarta.validation.Valid
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class CreateLenderRequest(
    @field:Size(max = 20, message = "Lender type must be INDIVIDUAL or CORPORATE") val lenderType: String = "INDIVIDUAL",
    @field:NotBlank @field:Size(max = 255, message = "Surname must be at most 255 characters") val surname: String,
    @field:NotBlank @field:Size(max = 255, message = "First name must be at most 255 characters") val firstName: String,
    @field:Size(max = 255, message = "Company name must be at most 255 characters") val companyName: String? = null,
    @field:Size(max = 50, message = "ID number must be at most 50 characters") val idNumber: String? = null,
    @field:Email @field:Size(max = 320, message = "Email must be at most 320 characters") val email: String? = null,
    @field:Size(max = 30, message = "Phone must be at most 30 characters") val phone: String? = null,
    @field:Size(max = 500, message = "Address must be at most 500 characters") val address: String? = null,
    @field:Size(max = 3, message = "Preferred currency must be at most 3 characters") val preferredCurrency: String? = "USD",
    @field:Size(max = 50, message = "Notification channel must be at most 50 characters") val notificationChannel: String? = "email",
    @field:Valid val nextOfKin: CreateNextOfKinRequest? = null,
    @field:Valid val paymentMethods: List<CreateLenderPaymentMethodRequest>? = null
)

data class CreateNextOfKinRequest(
    @field:NotBlank @field:Size(max = 255, message = "Full name must be at most 255 characters") val fullName: String,
    @field:NotBlank @field:Size(max = 255, message = "Relationship must be at most 255 characters") val relationship: String,
    @field:NotBlank @field:Size(max = 30, message = "Phone must be at most 30 characters") val phone: String,
    @field:Size(max = 320, message = "Email must be at most 320 characters") val email: String? = null,
    @field:Size(max = 500, message = "Physical address must be at most 500 characters") val physicalAddress: String? = null
)
