package com.credilink.entity

import com.credilink.enums.SubscriptionTier
import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "subscription_plans")
class SubscriptionPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "tier", nullable = false, unique = true)
    var tier: SubscriptionTier? = null

    @Column(name = "max_lenders", nullable = false)
    var maxLenders: Int? = null

    @Column(name = "max_loans", nullable = false)
    var maxLoans: Int? = null

    @Column(name = "max_users", nullable = false)
    var maxUsers: Int? = null

    @Column(name = "max_portfolios", nullable = false)
    var maxPortfolios: Int = 1

    @Column(name = "max_task_rules", nullable = false)
    var maxTaskRules: Int = 3

    @Column(name = "max_reminder_rules", nullable = false)
    var maxReminderRules: Int = 5

    @Column(name = "max_storage_mb", nullable = false)
    var maxStorageMb: Int = 100

    @Column(name = "audit_retention_days", nullable = false)
    var auditRetentionDays: Int = 30

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "export_formats", columnDefinition = "jsonb")
    var exportFormats: List<String> = listOf("CSV")

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "features", columnDefinition = "jsonb")
    var features: List<String> = emptyList()

    @Column(name = "monthly_price", nullable = false, precision = 10, scale = 2)
    var monthlyPrice: BigDecimal? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()
}
