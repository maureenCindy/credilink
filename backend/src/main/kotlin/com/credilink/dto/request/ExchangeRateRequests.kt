package com.credilink.dto.request

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal

data class CreateExchangeRateRequest(
    @field:NotBlank(message = "Source currency is required")
    val fromCurrency: String,

    @field:NotBlank(message = "Target currency is required")
    val toCurrency: String,

    @field:NotNull(message = "Rate is required")
    @field:DecimalMin(value = "0.000001", message = "Rate must be positive")
    val rate: BigDecimal,

    val source: String? = null,

    @field:NotBlank(message = "Effective date is required")
    val effectiveDate: String
)
