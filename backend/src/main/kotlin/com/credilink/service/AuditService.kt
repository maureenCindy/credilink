package com.credilink.service

import com.credilink.entity.AuditLog
import com.credilink.enums.AuditAction
import com.credilink.repository.AuditLogRepository
import org.slf4j.LoggerFactory
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.scheduling.annotation.Async
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service("appAuditService")
class AuditService(
    private val auditLogRepository: AuditLogRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Async("auditExecutor")
    @Transactional
    fun log(
        tenantId: UUID,
        userId: UUID,
        action: AuditAction,
        entityType: String,
        entityId: UUID? = null,
        description: String,
        beforeState: String? = null,
        afterState: String? = null
    ) {
        try {
            val auditLog = AuditLog().apply {
                this.tenantId = tenantId
                this.userId = userId
                this.action = action
                this.entityType = entityType
                this.entityId = entityId
                this.description = description
                this.beforeState = beforeState
                this.afterState = afterState
            }
            auditLogRepository.save(auditLog)
        } catch (e: Exception) {
            log.error("Failed to write audit log: tenant={}, action={}, entity={}", tenantId, action, entityType, e)
        }
    }

    @Transactional(readOnly = true)
    fun getAuditLogs(
        tenantId: UUID,
        entityType: String?,
        action: AuditAction?,
        userId: UUID?,
        pageable: Pageable
    ): Page<AuditLog> {
        return when {
            entityType != null -> auditLogRepository.findByTenantIdAndEntityType(tenantId, entityType, pageable)
            action != null -> auditLogRepository.findByTenantIdAndAction(tenantId, action, pageable)
            userId != null -> auditLogRepository.findByTenantIdAndUserId(tenantId, userId, pageable)
            else -> auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, pageable)
        }
    }

    @Transactional(readOnly = true)
    fun getEntityAuditLogs(
        tenantId: UUID,
        entityType: String,
        entityId: UUID,
        pageable: Pageable
    ): Page<AuditLog> {
        return auditLogRepository.findByTenantIdAndEntityTypeAndEntityIdOrderByCreatedAtDesc(
            tenantId, entityType, entityId, pageable
        )
    }
}
