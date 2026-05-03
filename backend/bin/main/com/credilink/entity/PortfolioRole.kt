package com.credilink.entity

import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "portfolio_roles",
    uniqueConstraints = [UniqueConstraint(columnNames = ["portfolio_id", "name"])]
)
class PortfolioRole {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "name", nullable = false, length = 50)
    var name: String? = null

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null

    @Column(name = "is_system", nullable = false)
    var isSystem: Boolean = false

    /**
     * Stable IAM role identifier for the corresponding `iam_roles` row. Used by syncToIam to
     * grant/revoke permissions on the right IAM role. Generated at portfolio-role creation
     * (e.g. "portfolio-role-{shortid}") and never changes for the lifetime of the role, even
     * if the user-facing name is renamed.
     */
    @Column(name = "iam_role_name", nullable = false, length = 100, updatable = false)
    var iamRoleName: String = ""

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "permissions", columnDefinition = "jsonb", nullable = false)
    var permissions: Map<String, Any> = emptyMap()

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()
}
