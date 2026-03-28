package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "loan_movements")
class LoanMovement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "loan_id", nullable = false)
    var loanId: UUID? = null

    @Column(name = "from_portfolio_id", nullable = false)
    var fromPortfolioId: UUID? = null

    @Column(name = "to_portfolio_id", nullable = false)
    var toPortfolioId: UUID? = null

    @Column(name = "moved_by", nullable = false)
    var movedBy: UUID? = null

    @Column(name = "reason", columnDefinition = "TEXT")
    var reason: String? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()
}
