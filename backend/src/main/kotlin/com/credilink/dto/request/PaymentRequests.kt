package com.credilink.dto.request

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal

data class RecordPaymentRequest(
    @field:NotBlank(message = "Repayment schedule ID is required")
    val repaymentScheduleId: String,

    @field:NotBlank(message = "Loan ID is required")
    val loanId: String,

    @field:NotNull(message = "Amount is required")
    @field:DecimalMin(value = "0.01", message = "Amount must be positive")
    val amount: BigDecimal,

    @field:NotBlank(message = "Currency is required")
    val currency: String,

    val exchangeRate: BigDecimal? = null,

    @field:NotBlank(message = "Payment method is required")
    val paymentMethod: String,

    val paymentReference: String? = null,

    @field:NotBlank(message = "Payment date is required")
    val paymentDate: String,

    val proofOfPaymentPath: String? = null
)

data class RejectPaymentRequest(
    @field:NotBlank(message = "Rejection reason is required")
    val reason: String
)
