package com.credilink.dto.request

import com.credilink.enums.InterestModel
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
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
    val disbursementDate: String,

    @field:NotBlank
    val maturityDate: String,

    @field:NotNull
    @field:Min(1)
    val repaymentPeriods: Int,

    val currency: String = "USD"
)
