package com.credilink.repository

import com.credilink.entity.AuditLog
import com.credilink.enums.AuditAction
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository("appAuditLogRepository")
interface AuditLogRepository : JpaRepository<AuditLog, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndEntityType(tenantId: UUID, entityType: String, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndAction(tenantId: UUID, action: AuditAction, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndUserId(tenantId: UUID, userId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndUserIdOrderByCreatedAtDesc(tenantId: UUID, userId: UUID, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndUserIdAndEntityType(tenantId: UUID, userId: UUID, entityType: String, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndUserIdAndAction(tenantId: UUID, userId: UUID, action: AuditAction, pageable: Pageable): Page<AuditLog>
    fun findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(tenantId: UUID, entityType: String, entityId: UUID, pageable: Pageable): Page<AuditLog>

    fun findByTenantIdAndCreatedAtBetweenOrderByCreatedAtDesc(
        tenantId: UUID, start: java.time.Instant, end: java.time.Instant, pageable: Pageable
    ): Page<AuditLog>

    fun findByTenantIdAndEntityTypeAndCreatedAtBetween(
        tenantId: UUID, entityType: String, start: java.time.Instant, end: java.time.Instant, pageable: Pageable
    ): Page<AuditLog>

    fun findByTenantIdAndActionAndCreatedAtBetween(
        tenantId: UUID, action: AuditAction, start: java.time.Instant, end: java.time.Instant, pageable: Pageable
    ): Page<AuditLog>

    fun findByTenantIdAndUserIdAndCreatedAtBetween(
        tenantId: UUID, userId: UUID, start: java.time.Instant, end: java.time.Instant, pageable: Pageable
    ): Page<AuditLog>

    fun findByTenantIdAndUserIdAndEntityTypeAndCreatedAtBetween(
        tenantId: UUID, userId: UUID, entityType: String, start: java.time.Instant, end: java.time.Instant, pageable: Pageable
    ): Page<AuditLog>

    fun findByTenantIdAndUserIdAndActionAndCreatedAtBetween(
        tenantId: UUID, userId: UUID, action: AuditAction, start: java.time.Instant, end: java.time.Instant, pageable: Pageable
    ): Page<AuditLog>
}
