package com.credilink.repository

import com.credilink.entity.AuditLog
import com.credilink.enums.AuditAction
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface AuditLogRepository : JpaRepository<AuditLog, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndEntityType(tenantId: UUID, entityType: String, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndAction(tenantId: UUID, action: AuditAction, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndUserId(tenantId: UUID, userId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(tenantId: UUID, entityType: String, entityId: UUID, pageable: Pageable): Page<AuditLog>
}
