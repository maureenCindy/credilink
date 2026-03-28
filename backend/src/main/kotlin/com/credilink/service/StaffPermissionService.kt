package com.credilink.service

import com.credilink.dto.response.EntityAccessResponse
import com.credilink.dto.response.UserPermissionsResponse
import com.credilink.exception.ForbiddenException
import com.credilink.permission.PermissionRegistry
import com.credilink.repository.UserRepository
import com.credilink.permission.ResponseShaper
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * Manages permission lookups for staff users.
 *
 * TODO: StaffGroup-based permissions were removed during the Investor→Lender migration.
 *       STAFF permission resolution is stubbed to return no-access defaults until
 *       portfolio roles are wired up.
 */
@Service
class StaffPermissionService(
    private val userRepository: UserRepository
) {

    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        /** Derived from PermissionRegistry — OWNER gets all actions for all entities */
        private val FULL_ACCESS: Map<String, EntityAccessResponse> =
            PermissionRegistry.ENTITIES.mapValues { (_, def) ->
                EntityAccessResponse(true, def.actions.map { it.key })
            }

        private val FULL_VISIBILITY: Map<String, String> =
            PermissionRegistry.ENTITIES.keys.associateWith { "full" }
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

        // TODO: StaffGroup lookup removed — stub no-access until portfolio roles replace this
        log.debug("STAFF permission lookup stubbed for user {} — returning no-access defaults", userId)
        return buildNoAccessResponse(role)
    }

    /**
     * Check if a user has access to a specific entity action.
     * OWNER always has access. STAFF checks their group.
     */
    @Transactional(readOnly = true)
    fun hasAccess(userId: UUID, tenantId: UUID, role: String, entity: String, action: String): Boolean {
        if (role == "OWNER") return true

        // TODO: StaffGroup lookup removed — deny STAFF access until portfolio roles replace this
        log.debug("STAFF access check stubbed for user {} — denying {}.{}", userId, entity, action)
        return false
    }

    fun requireAccess(auth: com.credilink.iam.AuthContext, entity: String, action: String) {
        if (!hasAccess(auth.userId, auth.tenantId, auth.role, entity, action)) {
            throw ForbiddenException("You do not have permission to perform this action")
        }
    }

    /**
     * Build a ResponseShaper for the current user.
     * OWNER gets bypass; STAFF gets their group's visibility map; unassigned gets NO_ACCESS.
     */
    @Transactional(readOnly = true)
    fun getResponseShaper(userId: UUID, tenantId: UUID, role: String): ResponseShaper {
        if (role == "OWNER") return ResponseShaper.OWNER_BYPASS

        // TODO: StaffGroup lookup removed — return NO_ACCESS until portfolio roles replace this
        log.debug("STAFF response shaper stubbed for user {} — returning NO_ACCESS", userId)
        return ResponseShaper.NO_ACCESS
    }

    @Deprecated("Use getResponseShaper instead", replaceWith = ReplaceWith("getResponseShaper(userId, tenantId, role)"))
    @Transactional(readOnly = true)
    fun getFieldMasker(userId: UUID, tenantId: UUID, role: String): ResponseShaper =
        getResponseShaper(userId, tenantId, role)

    /**
     * Get all group IDs a user belongs to.
     * TODO: StaffGroup membership removed — returns empty until portfolio roles replace this.
     */
    @Transactional(readOnly = true)
    fun getUserGroupIds(userId: UUID): List<UUID> {
        return emptyList()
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
