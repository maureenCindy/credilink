package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "portfolio_members",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "user_id"])]
)
class PortfolioMember {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "user_id", nullable = false)
    var userId: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_role_id", nullable = false)
    var portfolioRole: PortfolioRole? = null

    @Column(name = "invited_by")
    var invitedBy: UUID? = null

    @Column(name = "status", nullable = false, length = 20)
    var status: String = "PENDING"

    @Column(name = "accepted_at")
    var acceptedAt: Instant? = null

    @Column(name = "suspended_at")
    var suspendedAt: Instant? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()
}
