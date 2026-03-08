package com.credilink.dto.request

import com.credilink.enums.InterestModel
import jakarta.validation.constraints.*
import java.math.BigDecimal

data class CreateLoanRequest(
    @field:NotNull val investorId: String,
    @field:NotNull val interestModel: InterestModel,
    @field:NotBlank val currency: String = "USD",
    @field:NotNull @field:DecimalMin("0.01") val proceeds: BigDecimal,
    @field:NotNull @field:DecimalMin("0.01") val principalAmount: BigDecimal,
    @field:NotNull @field:DecimalMin("0.000001") val interestRate: BigDecimal,
    @field:NotBlank val disbursementDate: String,
    @field:NotBlank val maturityDate: String,
    @field:NotNull @field:Min(1) val repaymentPeriods: Int,
    val assetClass: String? = null,
    val exchangeRateAtDisburse: BigDecimal? = null,
    val notes: String? = null,
    val assignedOfficerId: String? = null
)
