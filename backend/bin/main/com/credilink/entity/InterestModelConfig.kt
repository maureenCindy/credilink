package com.credilink.entity

import com.credilink.enums.CompoundingFrequency
import com.credilink.enums.InterestMethod
import com.credilink.enums.RateType
import jakarta.persistence.*
import java.util.UUID

@Entity
@Table(
    name = "interest_models",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "name"])]
)
class InterestModelConfig : TenantAwareBaseEntity() {

    @Column(name = "portfolio_id", nullable = false, insertable = false, updatable = false)
    var portfolioId: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "name", nullable = false, length = 100)
    var name: String = ""

    @Enumerated(EnumType.STRING)
    @Column(name = "interest_method", nullable = false, length = 20)
    var interestMethod: InterestMethod? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "compounding_frequency", length = 20)
    var compoundingFrequency: CompoundingFrequency? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "rate_type", nullable = false, length = 20)
    var rateType: RateType = RateType.FIXED

    @Column(name = "is_system", nullable = false)
    var isSystem: Boolean = false
}
