package com.credilink.dto.request

import com.credilink.enums.InterestModel
import jakarta.validation.constraints.*
import java.math.BigDecimal

data class CreateLoanRequest(
    @field:NotNull val investorId: String,
    @field:NotNull val interestModel: InterestModel,
    @field:NotBlank @field:Size(max = 10, message = "Currency must be at most 10 characters") val currency: String = "USD",
    @field:NotNull @field:DecimalMin("0.01") val proceeds: BigDecimal,
    @field:NotNull @field:DecimalMin("0.01") val principalAmount: BigDecimal,
    @field:NotNull @field:DecimalMin("0.000001") val interestRate: BigDecimal,
    @field:NotBlank @field:Size(max = 30, message = "Disbursement date must be at most 30 characters") val disbursementDate: String,
    @field:NotBlank @field:Size(max = 30, message = "Maturity date must be at most 30 characters") val maturityDate: String,
    @field:NotNull @field:Min(1) val repaymentPeriods: Int,
    @field:Size(max = 255, message = "Asset class must be at most 255 characters") val assetClass: String? = null,
    val exchangeRateAtDisburse: BigDecimal? = null,
    @field:Size(max = 2000, message = "Notes must be at most 2000 characters") val notes: String? = null,
    val assignedOfficerId: String? = null
)
