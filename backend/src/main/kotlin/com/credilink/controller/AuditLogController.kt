package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.enums.AuditAction
import com.credilink.iam.AuthContext
import com.credilink.repository.AuditLogRepository
import com.credilink.repository.UserRepository
import dev.mpofusindie.iam.security.RequiresPermission
import org.springframework.data.domain.Pageable
import org.springframework.data.web.PageableDefault
import org.springframework.http.ResponseEntity
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.*
import java.util.UUID

data class AuditLogResponse(
    val id: String,
    val userId: String?,
    val userEmail: String?,
    val action: String,
    val entityType: String?,
    val entityId: String?,
    val description: String?,
    val beforeState: String?,
    val afterState: String?,
    val createdAt: String
)

@RestController
@RequestMapping("/api/v1/audit-logs")
class AuditLogController(
    private val auditLogRepository: AuditLogRepository,
    private val userRepository: UserRepository
) {

    @GetMapping
    @Transactional(readOnly = true)
    @RequiresPermission(resource = "auditlogs", action = "read")
    fun getAuditLogs(
        @RequestParam(required = false) entityType: String?,
        @RequestParam(required = false) action: String?,
        @RequestParam(required = false) userId: UUID?,
        @PageableDefault(size = 20, sort = ["createdAt"]) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<AuditLogResponse>>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        val isAdmin = auth.role.equals("Admin", ignoreCase = true) || auth.role.equals("Owner", ignoreCase = true)

        // Admin sees all logs; other roles see only their own actions
        val scopedUserId = if (isAdmin) userId else auth.userId

        val page = if (scopedUserId != null && !isAdmin) {
            // Non-admin: always scoped to own actions
            when {
                entityType != null -> auditLogRepository.findByTenantIdAndUserIdAndEntityType(tenantId, scopedUserId, entityType, pageable)
                action != null -> auditLogRepository.findByTenantIdAndUserIdAndAction(tenantId, scopedUserId, AuditAction.valueOf(action), pageable)
                else -> auditLogRepository.findByTenantIdAndUserIdOrderByCreatedAtDesc(tenantId, scopedUserId, pageable)
            }
        } else {
            // Admin: full access with optional filters
            when {
                entityType != null -> auditLogRepository.findByTenantIdAndEntityType(tenantId, entityType, pageable)
                action != null -> auditLogRepository.findByTenantIdAndAction(tenantId, AuditAction.valueOf(action), pageable)
                scopedUserId != null -> auditLogRepository.findByTenantIdAndUserId(tenantId, scopedUserId, pageable)
                else -> auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, pageable)
            }
        }

        // Batch-fetch user emails
        val userIds = page.content.mapNotNull { it.userId }.distinct()
        val userMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to it.email }
        } else emptyMap()

        val responses = page.content.map { log ->
            AuditLogResponse(
                id = log.id.toString(),
                userId = log.userId?.toString(),
                userEmail = log.userId?.let { userMap[it] },
                action = log.action?.name ?: "",
                entityType = log.entityType,
                entityId = log.entityId?.toString(),
                description = log.description,
                beforeState = log.beforeState,
                afterState = log.afterState,
                createdAt = log.createdAt.toString()
            )
        }

        return ResponseEntity.ok(ApiResponse(
            data = responses,
            message = "Success",
            status = 200,
            pagination = PaginationInfo(
                page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast
            )
        ))
    }
}
