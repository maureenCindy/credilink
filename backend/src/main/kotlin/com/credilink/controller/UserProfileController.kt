package com.credilink.controller

import com.credilink.dto.response.ApiResponse
import com.credilink.iam.AuthContext
import com.credilink.mapper.toResponse
import com.credilink.repository.UserRepository
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController

/**
 * User profile + legacy permission stubs.
 * Replaces deleted UserController and PermissionController.
 */
@RestController
@RequestMapping("/api/v1")
class UserProfileController(
    private val userRepository: UserRepository
) {
    @GetMapping("/users/me")
    fun getMe(): ResponseEntity<ApiResponse<Any>> {
        val auth = AuthContext.current()
        val user = userRepository.findById(auth.userId).orElseThrow()
        return ResponseEntity.ok(ApiResponse(data = user.toResponse(), message = "Success", status = 200))
    }

    /**
     * Stub — returns full access permissions.
     * Legacy endpoint used by PermissionProvider. Will be replaced
     * by portfolio-scoped permissions from IAM.
     */
    @GetMapping("/users/me/permissions")
    fun getMyPermissions(): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val auth = AuthContext.current()
        val permissions = mapOf(
            "role" to auth.role,
            "isFullAccess" to true,
            "staffGroupId" to null,
            "staffGroupName" to null,
            "featureAccess" to mapOf(
                "lenders" to mapOf("enabled" to true, "actions" to listOf("View List", "View Profile", "Create", "Edit", "Export", "View Documents", "Upload Documents")),
                "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "View Detail", "Create", "Edit", "Change Status", "Export", "View Documents", "Upload Documents", "Delete Documents")),
                "repayments" to mapOf("enabled" to true, "actions" to listOf("View Schedule", "Record Payment", "Upload Proof", "View Documents", "Export")),
                "payments" to mapOf("enabled" to true, "actions" to listOf("View", "Approve", "Reject", "Export")),
                "tasks" to mapOf("enabled" to true, "actions" to listOf("View Own", "View All", "Create", "Mark Complete")),
                "reports" to mapOf("enabled" to true, "actions" to listOf("View", "Export CSV", "Export PDF")),
                "analytics" to mapOf("enabled" to true, "actions" to listOf("View")),
                "auditlogs" to mapOf("enabled" to true, "actions" to listOf("View"))
            ),
            "fieldVisibility" to mapOf(
                "lenders" to "full",
                "loans" to "full",
                "repayments" to "full",
                "payments" to "full",
                "tasks" to "full"
            )
        )
        return ResponseEntity.ok(ApiResponse(data = permissions, message = "Success", status = 200))
    }

    /**
     * Stub — returns permission metadata.
     * Legacy endpoint used by PermissionProvider.
     */
    @GetMapping("/permissions/metadata")
    fun getPermissionMetadata(): ResponseEntity<ApiResponse<Map<String, Any?>>> {
        val metadata = mapOf(
            "version" to "1.0",
            "tiers" to listOf("none", "reference", "basic", "standard", "full"),
            "entities" to emptyMap<String, Any?>()
        )
        return ResponseEntity.ok(ApiResponse(data = metadata, message = "Success", status = 200))
    }
}
