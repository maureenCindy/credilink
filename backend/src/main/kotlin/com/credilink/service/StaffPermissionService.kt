package com.credilink.service

import com.credilink.dto.response.EntityAccessResponse
import com.credilink.dto.response.UserPermissionsResponse
import com.credilink.repository.StaffGroupMemberRepository
import com.credilink.repository.StaffGroupRepository
import com.credilink.repository.UserRepository
import com.credilink.permission.ResponseShaper
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class StaffPermissionService(
    private val userRepository: UserRepository,
    private val staffGroupRepository: StaffGroupRepository,
    private val staffGroupMemberRepository: StaffGroupMemberRepository
) {

    companion object {
        /** All entities and their full action sets — OWNER gets all of these */
        private val FULL_ACCESS: Map<String, EntityAccessResponse> = mapOf(
            "investors" to EntityAccessResponse(true, listOf("View List", "View Profile", "Create", "Edit", "Export")),
            "loans" to EntityAccessResponse(true, listOf("View List", "View Detail", "Create", "Edit", "Change Status", "Export")),
            "repayments" to EntityAccessResponse(true, listOf("View Schedule", "Record Payment", "Upload Proof", "Export")),
            "payments" to EntityAccessResponse(true, listOf("View", "Approve", "Reject", "Export")),
            "tasks" to EntityAccessResponse(true, listOf("View Own", "View All", "Create", "Mark Complete")),
            "reports" to EntityAccessResponse(true, listOf("View", "Export CSV", "Export PDF")),
            "agreements" to EntityAccessResponse(true, listOf("View", "Create", "Edit", "Delete", "Download")),
            "auditlogs" to EntityAccessResponse(true, listOf("View")),
        )

        private val FULL_VISIBILITY: Map<String, String> = mapOf(
            "investors" to "full",
            "loans" to "full",
            "repayments" to "full",
            "payments" to "full",
            "tasks" to "full",
            "reports" to "full",
            "agreements" to "full",
            "auditlogs" to "full",
        )
    }

    @Transactional(readOnly = true)
    fun getUserPermissions(userId: UUID, tenantId: UUID, role: String): UserPermissionsResponse {
        // OWNER gets full access — no group lookup needed
        if (role == "OWNER") {
            return UserPermissionsResponse(
                role = role,
                isFullAccess = true,
                staffGroupId = null,
                staffGroupName = null,
                featureAccess = FULL_ACCESS,
                fieldVisibility = FULL_VISIBILITY
            )
        }

        // STAFF — look up their assigned group
        val user = userRepository.findById(userId).orElse(null)
            ?: return buildNoAccessResponse(role)

        val groupId = user.staffGroupId
            ?: return buildNoAccessResponse(role)

        val group = staffGroupRepository.findByIdAndTenantId(groupId, tenantId)
            ?: return buildNoAccessResponse(role)

        // Convert the group's featureAccess map to typed response
        val featureAccess = group.featureAccess.mapValues { (_, config) ->
            @Suppress("UNCHECKED_CAST")
            val enabled = (config["enabled"] as? Boolean) ?: false
            val actions = (config["actions"] as? List<*>)?.filterIsInstance<String>() ?: emptyList()
            EntityAccessResponse(enabled = enabled, actions = actions)
        }

        return UserPermissionsResponse(
            role = role,
            isFullAccess = false,
            staffGroupId = groupId.toString(),
            staffGroupName = group.name,
            featureAccess = featureAccess,
            fieldVisibility = group.fieldVisibility
        )
    }

    /**
     * Check if a user has access to a specific entity action.
     * OWNER always has access. STAFF checks their group.
     */
    @Transactional(readOnly = true)
    fun hasAccess(userId: UUID, tenantId: UUID, role: String, entity: String, action: String): Boolean {
        if (role == "OWNER") return true

        val user = userRepository.findById(userId).orElse(null) ?: return false
        val groupId = user.staffGroupId ?: return false
        val group = staffGroupRepository.findByIdAndTenantId(groupId, tenantId) ?: return false

        val config = group.featureAccess[entity] ?: return false
        val enabled = (config["enabled"] as? Boolean) ?: false
        if (!enabled) return false

        @Suppress("UNCHECKED_CAST")
        val actions = (config["actions"] as? List<*>)?.filterIsInstance<String>() ?: emptyList()
        return action in actions
    }

    /**
     * Build a ResponseShaper for the current user.
     * OWNER gets bypass; STAFF gets their group's visibility map; unassigned gets NO_ACCESS.
     */
    @Transactional(readOnly = true)
    fun getResponseShaper(userId: UUID, tenantId: UUID, role: String): ResponseShaper {
        if (role == "OWNER") return ResponseShaper.OWNER_BYPASS

        val user = userRepository.findById(userId).orElse(null) ?: return ResponseShaper.NO_ACCESS
        val groupId = user.staffGroupId ?: return ResponseShaper.NO_ACCESS
        val group = staffGroupRepository.findByIdAndTenantId(groupId, tenantId) ?: return ResponseShaper.NO_ACCESS
        return ResponseShaper(group.fieldVisibility)
    }

    @Deprecated("Use getResponseShaper instead", replaceWith = ReplaceWith("getResponseShaper(userId, tenantId, role)"))
    @Transactional(readOnly = true)
    fun getFieldMasker(userId: UUID, tenantId: UUID, role: String): ResponseShaper =
        getResponseShaper(userId, tenantId, role)

    /**
     * Get all group IDs a user belongs to (via staff_group_members table).
     */
    @Transactional(readOnly = true)
    fun getUserGroupIds(userId: UUID): List<UUID> {
        return staffGroupMemberRepository.findByUserId(userId).mapNotNull { it.group?.id }
    }

    private fun buildNoAccessResponse(role: String): UserPermissionsResponse {
        val emptyAccess = FULL_ACCESS.keys.associateWith { EntityAccessResponse(false, emptyList()) }
        val emptyVisibility = FULL_VISIBILITY.keys.associateWith { "none" }
        return UserPermissionsResponse(
            role = role,
            isFullAccess = false,
            staffGroupId = null,
            staffGroupName = null,
            featureAccess = emptyAccess,
            fieldVisibility = emptyVisibility
        )
    }
}
