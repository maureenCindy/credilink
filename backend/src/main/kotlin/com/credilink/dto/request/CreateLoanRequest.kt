package com.credilink.dto.request

import com.credilink.enums.InterestModel
import jakarta.validation.constraints.*
import java.math.BigDecimal

data class CreateLoanRequest(
    @field:NotNull val lenderId: String,
    @field:NotNull val interestModel: InterestModel,
    @field:NotBlank @field:Size(max = 10) val currency: String = "USD",
    @field:NotNull @field:DecimalMin("0.01") val proceeds: BigDecimal,
    @field:NotNull @field:DecimalMin("0.01") val principalAmount: BigDecimal,
    @field:NotNull @field:DecimalMin("0.000001") val interestRate: BigDecimal,
    @field:NotNull @field:Min(1) val repaymentPeriods: Int,
    @field:Size(max = 2000) val notes: String? = null,
    val assignedRole: String? = null,
    val assignedOfficerId: String? = null
)

data class ActivateLoanRequest(
    @field:NotBlank val disbursementDate: String,
    @field:NotBlank val maturityDate: String
)
