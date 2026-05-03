package com.credilink.entity

import com.credilink.enums.*
import jakarta.persistence.*
import java.math.BigDecimal
import java.util.UUID

@Entity
@Table(
    name = "loan_products",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "name"])]
)
class LoanProduct : TenantAwareBaseEntity() {

    @Column(name = "portfolio_id", nullable = false, insertable = false, updatable = false)
    var portfolioId: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "name", nullable = false, length = 100)
    var name: String = ""

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null

    // ── Interest configuration (inlined) ──

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_method", length = 20)
    var interestMethod: InterestMethod? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "compounding_frequency", length = 20)
    var compoundingFrequency: CompoundingFrequency? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "rate_type", length = 20)
    var rateType: RateType = RateType.FIXED

    @Column(name = "rate_frequency", length = 5)
    var rateFrequency: String = "PA"

    // ── Repayment configuration (inlined) ──

    /** Comma-separated list of allowed payment frequencies (e.g. "MONTHLY,QUARTERLY") */
    @Column(name = "allowed_payment_frequencies", length = 200)
    var allowedPaymentFrequencies: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "default_payment_frequency", length = 20)
    var defaultPaymentFrequency: PaymentFrequency? = null

    fun getAllowedFrequencyList(): List<PaymentFrequency> =
        allowedPaymentFrequencies?.split(",")
            ?.filter { it.isNotBlank() }
            ?.map { PaymentFrequency.valueOf(it.trim()) }
            ?: listOfNotNull(defaultPaymentFrequency)

    fun setAllowedFrequencyList(frequencies: List<PaymentFrequency>) {
        allowedPaymentFrequencies = frequencies.joinToString(",") { it.name }
    }

    @Enumerated(EnumType.STRING)
    @Column(name = "principal_payment_type", length = 20)
    var principalPaymentType: PrincipalPaymentType? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_payment_timing", length = 20)
    var interestPaymentTiming: InterestPaymentTiming = InterestPaymentTiming.PERIODIC

    @Enumerated(EnumType.STRING)
    @Column(name = "grace_period_type", length = 20)
    var gracePeriodType: GracePeriodType = GracePeriodType.NONE

    @Column(name = "grace_period_duration")
    var gracePeriodDuration: Int = 0

    // ── Defaults & bounds ──

    @Column(name = "default_rate", precision = 12, scale = 6)
    var defaultRate: BigDecimal? = null

    @Column(name = "default_tenor")
    var defaultTenor: Int? = null

    @Column(name = "min_principal", precision = 18, scale = 2)
    var minPrincipal: BigDecimal? = null

    @Column(name = "max_principal", precision = 18, scale = 2)
    var maxPrincipal: BigDecimal? = null

    @Column(name = "min_rate", precision = 12, scale = 6)
    var minRate: BigDecimal? = null

    @Column(name = "max_rate", precision = 12, scale = 6)
    var maxRate: BigDecimal? = null

    @Column(name = "min_tenor")
    var minTenor: Int? = null

    @Column(name = "max_tenor")
    var maxTenor: Int? = null

    @Column(name = "currency", length = 3)
    var currency: String? = null

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = true

    // Legacy FK references — nullable, no longer required
    @Column(name = "interest_model_id", insertable = false, updatable = false)
    var interestModelId: UUID? = null

    @Column(name = "repayment_model_id", insertable = false, updatable = false)
    var repaymentModelId: UUID? = null
}
