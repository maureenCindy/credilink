package com.credilink.dto.request

import com.credilink.enums.*
import jakarta.validation.constraints.Min
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import java.math.BigDecimal

data class CreateLoanProductRequest(
    @field:NotBlank val name: String,
    val description: String? = null,
    // Interest config
    @field:NotNull val interestMethod: InterestMethod,
    val compoundingFrequency: CompoundingFrequency? = null,
    val rateFrequency: String = "PA",
    // Repayment config
    val allowedPaymentFrequencies: List<PaymentFrequency>,
    @field:NotNull val defaultPaymentFrequency: PaymentFrequency,
    @field:NotNull val principalPaymentType: PrincipalPaymentType,
    val interestPaymentTiming: InterestPaymentTiming = InterestPaymentTiming.PERIODIC,
    val gracePeriodType: GracePeriodType = GracePeriodType.NONE,
    @field:Min(0) val gracePeriodDuration: Int = 0,
    // Defaults & bounds
    val defaultRate: BigDecimal? = null,
    val defaultTenor: Int? = null,
    val minPrincipal: BigDecimal? = null,
    val maxPrincipal: BigDecimal? = null,
    val minRate: BigDecimal? = null,
    val maxRate: BigDecimal? = null,
    val minTenor: Int? = null,
    val maxTenor: Int? = null,
    val currency: String? = null,
)

data class UpdateLoanProductRequest(
    val name: String? = null,
    val description: String? = null,
    val interestMethod: InterestMethod? = null,
    val compoundingFrequency: CompoundingFrequency? = null,
    val rateFrequency: String? = null,
    val allowedPaymentFrequencies: List<PaymentFrequency>? = null,
    val defaultPaymentFrequency: PaymentFrequency? = null,
    val principalPaymentType: PrincipalPaymentType? = null,
    val interestPaymentTiming: InterestPaymentTiming? = null,
    val gracePeriodType: GracePeriodType? = null,
    val gracePeriodDuration: Int? = null,
    val defaultRate: BigDecimal? = null,
    val defaultTenor: Int? = null,
    val minPrincipal: BigDecimal? = null,
    val maxPrincipal: BigDecimal? = null,
    val minRate: BigDecimal? = null,
    val maxRate: BigDecimal? = null,
    val minTenor: Int? = null,
    val maxTenor: Int? = null,
    val currency: String? = null,
)
