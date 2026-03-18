package com.credilink.entity

import com.credilink.enums.SubscriptionTier
import jakarta.persistence.*
import java.math.BigDecimal

@Entity
@Table(name = "subscription_plans")
class SubscriptionPlan : BaseEntity() {

    @Enumerated(EnumType.STRING)
    @Column(name = "tier", nullable = false, unique = true)
    var tier: SubscriptionTier? = null

    @Column(name = "max_investors", nullable = false)
    var maxInvestors: Int? = null

    @Column(name = "max_loans", nullable = false)
    var maxLoans: Int? = null

    @Column(name = "max_users", nullable = false)
    var maxUsers: Int? = null

    @Column(name = "features", columnDefinition = "TEXT")
    var features: String? = null

    @Column(name = "monthly_price", nullable = false, precision = 10, scale = 2)
    var monthlyPrice: BigDecimal? = null

    @Column(name = "monthly_price_zar", nullable = false, precision = 10, scale = 2)
    var monthlyPriceZar: BigDecimal? = null
}
