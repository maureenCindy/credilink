package com.credilink.dto.request

import com.credilink.enums.InterestModel
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

data class LoanPreviewRequest(
    @field:NotNull
    val interestModel: InterestModel,

    @field:NotNull
    @field:DecimalMin("1000")
    val principal: BigDecimal,

    @field:NotNull
    @field:DecimalMin("0.000001")
    val annualNominalRate: BigDecimal,

    @field:NotBlank
    @field:Size(max = 30, message = "Disbursement date must be at most 30 characters")
    val disbursementDate: String,

    @field:NotBlank
    @field:Size(max = 30, message = "Maturity date must be at most 30 characters")
    val maturityDate: String,

    @field:NotNull
    @field:Min(1)
    val repaymentPeriods: Int,

    @field:Size(max = 10, message = "Currency must be at most 10 characters")
    val currency: String = "USD"
)
