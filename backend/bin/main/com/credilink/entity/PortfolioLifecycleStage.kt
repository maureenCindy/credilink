package com.credilink.entity

import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "portfolio_lifecycle_stages",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "stage"])]
)
class PortfolioLifecycleStage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "stage", nullable = false, length = 30)
    var stage: String = ""

    @Column(name = "description", length = 255)
    var description: String? = null

    @Column(name = "is_enabled", nullable = false)
    var isEnabled: Boolean = true

    @Column(name = "is_required", nullable = false)
    var isRequired: Boolean = false

    @Column(name = "display_order", nullable = false)
    var displayOrder: Int = 0

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant = Instant.now()
}
