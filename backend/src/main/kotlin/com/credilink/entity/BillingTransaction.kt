package com.credilink.entity

import com.credilink.enums.BillingTransactionStatus
import com.credilink.enums.SubscriptionTier
import jakarta.persistence.*
import java.math.BigDecimal

@Entity
@Table(name = "billing_transactions")
class BillingTransaction : TenantAwareBaseEntity() {

    @Enumerated(EnumType.STRING)
    @Column(name = "target_tier", nullable = false, length = 20)
    var targetTier: SubscriptionTier? = null

    @Column(name = "amount", nullable = false, precision = 10, scale = 2)
    var amount: BigDecimal? = null

    @Column(name = "currency", nullable = false, length = 3)
    var currency: String? = null

    @Column(name = "provider_reference", length = 255)
    var providerReference: String? = null

    @Column(name = "checkout_id", length = 255)
    var checkoutId: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    var status: BillingTransactionStatus = BillingTransactionStatus.PENDING
}
