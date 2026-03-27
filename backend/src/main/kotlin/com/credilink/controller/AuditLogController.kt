package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.dto.response.AuditLogResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.enums.AuditAction
import com.credilink.mapper.toResponse
import com.credilink.security.CustomUserDetails
import com.credilink.service.AuditService
import com.credilink.service.StaffPermissionService
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.http.ResponseEntity
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty
import org.springframework.web.bind.annotation.*
import java.util.UUID

@RestController
@RequestMapping("/api/v1/audit-logs")
@ConditionalOnProperty(prefix = "iam", name = ["enabled"], havingValue = "false", matchIfMissing = true)
class AuditLogController(
    private val auditService: AuditService,
    private val staffPermissionService: StaffPermissionService
) {

    @GetMapping
    @PreAuthorize("hasAnyRole('OWNER', 'STAFF')")
    fun getAuditLogs(
        @AuthenticationPrincipal user: CustomUserDetails,
        @RequestParam(required = false) entityType: String?,
        @RequestParam(required = false) action: AuditAction?,
        @RequestParam(required = false) userId: UUID?,
        @RequestParam(defaultValue = "0") page: Int,
        @RequestParam(defaultValue = "20") size: Int
    ): ResponseEntity<ApiResponse<List<AuditLogResponse>>> {
        staffPermissionService.requireAccess(user, "auditlogs", "View")
        val pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"))
        val result = auditService.getAuditLogs(user.tenantId, entityType, action, userId, pageable)

        return ResponseEntity.ok(
            ApiResponse(
                data = result.content.map { it.toResponse() },
                message = "Success",
                status = 200,
                pagination = PaginationInfo(
                    page = result.number,
                    size = result.size,
                    totalElements = result.totalElements,
                    totalPages = result.totalPages,
                    isFirst = result.isFirst,
                    isLast = result.isLast
                )
            )
        )
    }
}
