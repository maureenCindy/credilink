package com.credilink.entity

import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "portfolio_reminder_rules")
class PortfolioReminderRule {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    /**
     * BEFORE_DUE, ON_DUE, AFTER_DUE, BEFORE_MATURITY
     */
    @Column(name = "trigger_type", nullable = false, length = 20)
    var triggerType: String = "BEFORE_DUE"

    @Column(name = "days_offset", nullable = false)
    var daysOffset: Int = 0

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "channels", columnDefinition = "jsonb", nullable = false)
    var channels: List<String> = listOf("email")

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "audience_roles", columnDefinition = "jsonb", nullable = false)
    var audienceRoles: List<String> = listOf("Admin")

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = true

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()

    @Column(name = "updated_at", nullable = false)
    var updatedAt: Instant = Instant.now()
}
