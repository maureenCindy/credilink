package com.credilink.dto.request

import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

data class RecordPaymentRequest(
    @field:Size(max = 255, message = "Repayment schedule ID must be at most 255 characters")
    val repaymentScheduleId: String? = null,

    @field:NotBlank(message = "Loan ID is required")
    @field:Size(max = 255, message = "Loan ID must be at most 255 characters")
    val loanId: String,

    @field:NotNull(message = "Amount is required")
    @field:DecimalMin(value = "0.01", message = "Amount must be positive")
    val amount: BigDecimal,

    @field:NotBlank(message = "Currency is required")
    @field:Size(max = 10, message = "Currency must be at most 10 characters")
    val currency: String,

    val exchangeRate: BigDecimal? = null,

    @field:NotBlank(message = "Payment method is required")
    @field:Size(max = 255, message = "Payment method must be at most 255 characters")
    val paymentMethod: String,

    @field:Size(max = 500, message = "Payment reference must be at most 500 characters")
    val paymentReference: String? = null,

    @field:NotBlank(message = "Payment date is required")
    @field:Size(max = 30, message = "Payment date must be at most 30 characters")
    val paymentDate: String,

    @field:Size(max = 2048, message = "Proof of payment path must be at most 2048 characters")
    val proofOfPaymentPath: String? = null
)

data class RejectPaymentRequest(
    @field:NotBlank(message = "Rejection reason is required")
    @field:Size(max = 2000, message = "Reason must be at most 2000 characters")
    val reason: String
)

/** Borrower-side: record a repayment made to a lender, distributed across one or more installments. */
data class RecordRepaymentRequest(
    @field:NotNull(message = "Amount is required")
    @field:DecimalMin(value = "0.01", message = "Amount must be positive")
    val amount: BigDecimal,

    @field:NotBlank(message = "Currency is required")
    @field:Size(max = 10) val currency: String,

    val exchangeRate: BigDecimal? = null,

    @field:NotBlank(message = "Payment method is required")
    @field:Size(max = 255) val paymentMethod: String,

    @field:Size(max = 500) val paymentReference: String? = null,

    @field:NotBlank(message = "Payment date is required")
    @field:Size(max = 30) val paymentDate: String,

    @field:Size(max = 2048) val proofOfPaymentPath: String? = null,

    /** One or more allocations across installments. Sum of amounts ≤ payment amount and each ≤ remaining due on its entry. */
    @field:NotNull val allocations: List<RepaymentAllocationItem>,
)

data class RepaymentAllocationItem(
    @field:NotBlank val repaymentScheduleId: String,
    @field:NotNull @field:DecimalMin("0.01") val amount: BigDecimal,
)
