package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "subscriptions")
class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "tenant_id", nullable = false)
    var tenantId: UUID? = null

    @Column(name = "plan_id", nullable = false)
    var planId: UUID? = null

    @Column(name = "status", nullable = false, length = 20)
    var status: String = "ACTIVE"

    @Column(name = "started_at", nullable = false)
    var startedAt: Instant = Instant.now()

    @Column(name = "current_period_start")
    var currentPeriodStart: LocalDate? = null

    @Column(name = "current_period_end")
    var currentPeriodEnd: LocalDate? = null

    @Column(name = "cancelled_at")
    var cancelledAt: Instant? = null

    @Column(name = "stripe_subscription_id", length = 255)
    var stripeSubscriptionId: String? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant = Instant.now()
}
