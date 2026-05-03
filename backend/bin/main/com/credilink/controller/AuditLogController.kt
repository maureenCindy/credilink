package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.enums.AuditAction
import com.credilink.iam.AuthContext
import com.credilink.repository.AuditLogRepository
import com.credilink.repository.UserRepository
import dev.mpofusindie.iam.security.RequiresPermission
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Sort
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpHeaders
import org.springframework.http.MediaType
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
    private val userRepository: UserRepository,
    private val staffPermissionService: com.credilink.service.StaffPermissionService,
) {

    @GetMapping
    @Transactional(readOnly = true)
    @RequiresPermission(resource = "auditlogs", action = "read")
    fun getAuditLogs(
        @RequestParam(required = false) entityType: String?,
        @RequestParam(required = false) action: String?,
        @RequestParam(required = false) userId: UUID?,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
        @PageableDefault(size = 20, sort = ["createdAt"]) pageable: Pageable
    ): ResponseEntity<ApiResponse<List<AuditLogResponse>>> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        // Trusted-user check via permission, not role-name string. Tenant Owners pass via bypass.
        // The annotation already requires auditlogs:read; this hasAccess call answers a finer
        // question: is this user trusted enough to see *other people's* audit entries.
        val isAdmin = staffPermissionService.hasAccess(auth.userId, auth.tenantId, auth.role, "members", "Invite")
        val scopedUserId = if (isAdmin) userId else auth.userId

        val page = queryLogs(tenantId, isAdmin, scopedUserId, entityType, action, dateFrom, dateTo, pageable)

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

    @GetMapping("/export.csv", produces = ["text/csv"])
    @Transactional(readOnly = true)
    @RequiresPermission(resource = "auditlogs", action = "read")
    fun exportCsv(
        @RequestParam(required = false) entityType: String?,
        @RequestParam(required = false) action: String?,
        @RequestParam(required = false) userId: UUID?,
        @RequestParam(required = false) dateFrom: String?,
        @RequestParam(required = false) dateTo: String?,
    ): ResponseEntity<String> {
        val auth = AuthContext.current()
        val tenantId = auth.tenantId
        // Trusted-user check via permission, not role-name string. Tenant Owners pass via bypass.
        // The annotation already requires auditlogs:read; this hasAccess call answers a finer
        // question: is this user trusted enough to see *other people's* audit entries.
        val isAdmin = staffPermissionService.hasAccess(auth.userId, auth.tenantId, auth.role, "members", "Invite")
        val scopedUserId = if (isAdmin) userId else auth.userId

        // Pull a large page (matches CSV export expectations — full set, not just current page)
        val pageable: Pageable = PageRequest.of(0, 10_000, Sort.by(Sort.Direction.DESC, "createdAt"))
        val rows = queryLogs(tenantId, isAdmin, scopedUserId, entityType, action, dateFrom, dateTo, pageable).content

        val userIds = rows.mapNotNull { it.userId }.distinct()
        val emailMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to (it.email ?: "") }
        } else emptyMap()

        val csv = buildString {
            append("Date,User,Action,Entity Type,Entity ID,Description\n")
            rows.forEach { log ->
                val email = log.userId?.let { emailMap[it] } ?: ""
                appendLine(listOf(
                    log.createdAt?.toString() ?: "",
                    email,
                    log.action?.name ?: "",
                    log.entityType ?: "",
                    log.entityId?.toString() ?: "",
                    csvEscape(log.description ?: ""),
                ).joinToString(","))
            }
        }

        val today = java.time.LocalDate.now().toString()
        val headers = HttpHeaders().apply {
            contentType = MediaType.parseMediaType("text/csv; charset=utf-8")
            set(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"audit-log-$today.csv\"")
        }
        return ResponseEntity.ok().headers(headers).body(csv)
    }

    /**
     * Single source of truth for filter logic — both list and CSV export call this.
     * Date range, when provided, takes precedence over plain "no-date" queries.
     */
    private fun queryLogs(
        tenantId: UUID,
        isAdmin: Boolean,
        scopedUserId: UUID?,
        entityType: String?,
        action: String?,
        dateFrom: String?,
        dateTo: String?,
        pageable: Pageable,
    ): org.springframework.data.domain.Page<com.credilink.entity.AuditLog> {
        val (start, end) = parseDateRange(dateFrom, dateTo)
        val hasDate = start != null && end != null
        val act = action?.let { runCatching { AuditAction.valueOf(it) }.getOrNull() }

        // Non-admin: scoped to own actions
        if (scopedUserId != null && !isAdmin) {
            return when {
                hasDate && entityType != null ->
                    auditLogRepository.findByTenantIdAndUserIdAndEntityTypeAndCreatedAtBetween(tenantId, scopedUserId, entityType, start!!, end!!, pageable)
                hasDate && act != null ->
                    auditLogRepository.findByTenantIdAndUserIdAndActionAndCreatedAtBetween(tenantId, scopedUserId, act, start!!, end!!, pageable)
                hasDate ->
                    auditLogRepository.findByTenantIdAndUserIdAndCreatedAtBetween(tenantId, scopedUserId, start!!, end!!, pageable)
                entityType != null ->
                    auditLogRepository.findByTenantIdAndUserIdAndEntityType(tenantId, scopedUserId, entityType, pageable)
                act != null ->
                    auditLogRepository.findByTenantIdAndUserIdAndAction(tenantId, scopedUserId, act, pageable)
                else ->
                    auditLogRepository.findByTenantIdAndUserIdOrderByCreatedAtDesc(tenantId, scopedUserId, pageable)
            }
        }
        // Admin
        return when {
            hasDate && entityType != null ->
                auditLogRepository.findByTenantIdAndEntityTypeAndCreatedAtBetween(tenantId, entityType, start!!, end!!, pageable)
            hasDate && act != null ->
                auditLogRepository.findByTenantIdAndActionAndCreatedAtBetween(tenantId, act, start!!, end!!, pageable)
            hasDate && scopedUserId != null ->
                auditLogRepository.findByTenantIdAndUserIdAndCreatedAtBetween(tenantId, scopedUserId, start!!, end!!, pageable)
            hasDate ->
                auditLogRepository.findByTenantIdAndCreatedAtBetweenOrderByCreatedAtDesc(tenantId, start!!, end!!, pageable)
            entityType != null ->
                auditLogRepository.findByTenantIdAndEntityType(tenantId, entityType, pageable)
            act != null ->
                auditLogRepository.findByTenantIdAndAction(tenantId, act, pageable)
            scopedUserId != null ->
                auditLogRepository.findByTenantIdAndUserId(tenantId, scopedUserId, pageable)
            else ->
                auditLogRepository.findByTenantIdOrderByCreatedAtDesc(tenantId, pageable)
        }
    }

    /** Parse YYYY-MM-DD strings to start-of-day / end-of-day UTC instants. Returns nulls if either is missing. */
    private fun parseDateRange(dateFrom: String?, dateTo: String?): Pair<java.time.Instant?, java.time.Instant?> {
        if (dateFrom.isNullOrBlank() || dateTo.isNullOrBlank()) return null to null
        return try {
            val start = java.time.LocalDate.parse(dateFrom).atStartOfDay(java.time.ZoneOffset.UTC).toInstant()
            val end = java.time.LocalDate.parse(dateTo).atTime(23, 59, 59).atZone(java.time.ZoneOffset.UTC).toInstant()
            start to end
        } catch (_: Exception) {
            null to null
        }
    }

    private fun csvEscape(value: String): String {
        if (value.isEmpty()) return ""
        val needsQuotes = value.contains(',') || value.contains('"') || value.contains('\n') || value.contains('\r')
        val escaped = value.replace("\"", "\"\"")
        return if (needsQuotes) "\"$escaped\"" else escaped
    }
}
