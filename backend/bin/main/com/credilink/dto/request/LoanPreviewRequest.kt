package com.credilink.dto.request

import com.credilink.enums.CompoundingFrequency
import com.credilink.enums.InterestMethod
import com.credilink.enums.InterestModel
import com.credilink.enums.PaymentFrequency
import com.credilink.enums.PrincipalPaymentType
import jakarta.validation.constraints.DecimalMin
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import java.math.BigDecimal

/**
 * Loan preview request. Two modes, controlled by which set of fields the caller fills:
 *
 *  - **Legacy mode** — caller passes `interestModel` only. The service routes to
 *    `InterestCalculator` which knows COMPOUNDED_BULLET / NON_COMPOUND_MONTHLY /
 *    NON_COMPOUND_BULLET. Used by older callers and by the create-loan path on existing
 *    legacy loans.
 *  - **Product-engine mode** — caller passes `interestMethod` + `paymentFrequency` +
 *    `principalPaymentType` (and `compoundingFrequency` when compound). Service routes to
 *    `LoanCalculationEngine` which produces correct numbers across the full product matrix.
 *    The frontend calculator and create-loan wizard use this mode.
 *
 * The two modes are mutually exclusive — bean validation enforces it via
 * `LoanPreviewRequestValidator`.
 */
data class LoanPreviewRequest(
    /** Legacy mode only. Leave null for product-engine mode. */
    val interestModel: InterestModel? = null,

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
    val currency: String = "USD",

    // ── Product-engine fields ──
    val interestMethod: InterestMethod? = null,
    val compoundingFrequency: CompoundingFrequency? = null,
    val paymentFrequency: PaymentFrequency? = null,
    val principalPaymentType: PrincipalPaymentType? = null,
) {
    /** True when the caller filled the product-engine fields. */
    fun isProductEngineMode(): Boolean = interestMethod != null && paymentFrequency != null && principalPaymentType != null
}
