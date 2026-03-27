package com.credilink.entity

import com.credilink.enums.AuditAction
import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.util.UUID

/**
 * Append-only audit log entity. Updates are not permitted on this entity.
 * While it extends TenantAwareBaseEntity (which includes updatedAt via BaseEntity),
 * the service layer must enforce that records are never updated after creation.
 */
@Entity(name = "AppAuditLog")
@Table(name = "audit_logs")
class AuditLog : TenantAwareBaseEntity() {

    @Column(name = "user_id")
    var userId: UUID? = null

    @Column(name = "user_role", length = 20)
    var userRole: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "action", nullable = false)
    var action: AuditAction? = null

    @Column(name = "entity_type", nullable = false, length = 50)
    var entityType: String? = null

    @Column(name = "entity_id")
    var entityId: UUID? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "before_state", columnDefinition = "jsonb")
    var beforeState: String? = null

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "after_state", columnDefinition = "jsonb")
    var afterState: String? = null

    @Column(name = "ip_address", length = 45)
    var ipAddress: String? = null

    @Column(name = "user_agent", length = 255)
    var userAgent: String? = null

    @Column(name = "description", columnDefinition = "TEXT")
    var description: String? = null
}
