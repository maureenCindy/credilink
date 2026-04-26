package com.credilink.entity

import jakarta.persistence.*
import java.math.BigDecimal
import java.util.UUID

@Entity
@Table(name = "payment_allocations")
class PaymentAllocation : TenantAwareBaseEntity() {

    @Column(name = "payment_id", nullable = false)
    var paymentId: UUID? = null

    @Column(name = "repayment_schedule_id", nullable = false)
    var repaymentScheduleId: UUID? = null

    @Column(name = "amount", nullable = false, precision = 18, scale = 2)
    var amount: BigDecimal? = null
}
