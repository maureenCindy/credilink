package com.credilink.dto.request

import com.credilink.enums.*
import jakarta.validation.constraints.*
import java.math.BigDecimal

data class CreateLoanRequest(
    @field:NotNull val lenderId: String,
    val loanProductId: String? = null,
    // New product-based fields
    val interestMethod: InterestMethod? = null,
    val compoundingFrequency: CompoundingFrequency? = null,
    val rateFrequency: String? = "PA",
    val paymentFrequency: PaymentFrequency? = null,
    val principalPaymentType: PrincipalPaymentType? = null,
    val tenorMonths: Int? = null,
    // Legacy field — still accepted
    val interestModel: InterestModel? = null,
    @field:Min(1) val repaymentPeriods: Int? = null,
    // Common fields
    @field:NotBlank @field:Size(max = 10) val currency: String = "USD",
    @field:NotNull @field:DecimalMin("0.01") val proceeds: BigDecimal,
    @field:NotNull @field:DecimalMin("0.01") val principalAmount: BigDecimal,
    @field:DecimalMin("0.000001") val interestRate: BigDecimal? = null,
    val disbursementDate: String? = null,
    @field:Size(max = 2000) val notes: String? = null,
    val assignedOfficerId: String? = null,
)

data class ActivateLoanRequest(
    @field:NotBlank val disbursementDate: String,
    @field:NotBlank val maturityDate: String
)
