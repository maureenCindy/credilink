package com.credilink.dto.request

import com.credilink.enums.*
import jakarta.validation.constraints.*
import java.math.BigDecimal

/**
 * Updates a DRAFT loan in place. All fields optional — only provided fields are applied.
 *
 * Lender CAN be changed while the draft is in DRAFTING phase (no approvals submitted).
 * Once the draft enters AWAITING / READY (approvers reviewed the original lender), the
 * service rejects lender changes — the UI already locks Edit at that point, but the
 * service is defensive in case a client bypasses the gate.
 *
 * Currency is intentionally not changeable in-place — changing it would invalidate every
 * monetary field on the loan and any projections derived from them. Cancel + recreate is the
 * supported path if a different currency is needed.
 */
data class UpdateDraftLoanRequest(
    val lenderId: String? = null,
    val loanProductId: String? = null,
    val interestMethod: InterestMethod? = null,
    val compoundingFrequency: CompoundingFrequency? = null,
    val rateFrequency: String? = null,
    val paymentFrequency: PaymentFrequency? = null,
    val principalPaymentType: PrincipalPaymentType? = null,
    val tenorMonths: Int? = null,
    @field:Min(1) val repaymentPeriods: Int? = null,
    @field:Size(max = 10) val currency: String? = null,
    @field:DecimalMin("0.01") val proceeds: BigDecimal? = null,
    @field:DecimalMin("0.01") val principalAmount: BigDecimal? = null,
    @field:DecimalMin("0.000001") val interestRate: BigDecimal? = null,
    val disbursementDate: String? = null,
    @field:Size(max = 2000) val notes: String? = null,
    val assignedOfficerId: String? = null,
)
