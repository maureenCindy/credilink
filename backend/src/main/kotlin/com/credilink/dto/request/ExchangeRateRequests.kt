package com.credilink.dto.request

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

data class CreateExchangeRateRequest(
    @field:NotBlank(message = "Source currency is required")
    @field:Size(max = 10, message = "Source currency must be at most 10 characters")
    val fromCurrency: String,

    @field:NotBlank(message = "Target currency is required")
    @field:Size(max = 10, message = "Target currency must be at most 10 characters")
    val toCurrency: String,

    @field:NotNull(message = "Rate is required")
    @field:DecimalMin(value = "0.000001", message = "Rate must be positive")
    val rate: BigDecimal,

    @field:Size(max = 255, message = "Source must be at most 255 characters")
    val source: String? = null,

    @field:NotBlank(message = "Effective date is required")
    @field:Size(max = 30, message = "Effective date must be at most 30 characters")
    val effectiveDate: String
)

data class UpdateExchangeRateRequest(
    @field:NotNull(message = "Rate is required")
    @field:DecimalMin(value = "0.000001", message = "Rate must be positive")
    val rate: BigDecimal,

    @field:Size(max = 255, message = "Source must be at most 255 characters")
    val source: String? = null,
)
