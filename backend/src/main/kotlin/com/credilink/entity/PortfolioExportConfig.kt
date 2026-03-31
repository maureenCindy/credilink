package com.credilink.entity

import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "portfolio_export_configs",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "report_type"])]
)
class PortfolioExportConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "report_type", nullable = false, length = 50)
    var reportType: String = ""

    /** Fields that are enabled for export. If null/empty, all fields are available. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "enabled_fields", columnDefinition = "jsonb")
    var enabledFields: List<String>? = null

    /** Fields that are explicitly disabled (takes precedence). */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "disabled_fields", columnDefinition = "jsonb")
    var disabledFields: List<String>? = null

    @Column(name = "updated_at")
    var updatedAt: Instant = Instant.now()

    @Column(name = "updated_by")
    var updatedBy: UUID? = null
}
