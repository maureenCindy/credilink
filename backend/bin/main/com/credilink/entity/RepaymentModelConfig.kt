package com.credilink.entity

import com.credilink.enums.GracePeriodType
import com.credilink.enums.InterestPaymentTiming
import com.credilink.enums.PaymentFrequency
import com.credilink.enums.PrincipalPaymentType
import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(
    name = "repayment_models",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "name"])]
)
class RepaymentModelConfig : TenantAwareBaseEntity() {

    @Column(name = "portfolio_id", nullable = false, insertable = false, updatable = false)
    var portfolioId: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "name", nullable = false, length = 100)
    var name: String = ""

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_frequency", nullable = false, length = 20)
    var paymentFrequency: PaymentFrequency? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "principal_payment_type", nullable = false, length = 20)
    var principalPaymentType: PrincipalPaymentType? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_payment_timing", nullable = false, length = 20)
    var interestPaymentTiming: InterestPaymentTiming = InterestPaymentTiming.PERIODIC

    @Enumerated(EnumType.STRING)
    @Column(name = "grace_period_type", nullable = false, length = 20)
    var gracePeriodType: GracePeriodType = GracePeriodType.NONE

    @Column(name = "grace_period_duration", nullable = false)
    var gracePeriodDuration: Int = 0

    @Column(name = "is_system", nullable = false)
    var isSystem: Boolean = false
}
