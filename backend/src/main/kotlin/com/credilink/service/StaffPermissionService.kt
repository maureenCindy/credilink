package com.credilink.service

import com.credilink.dto.response.EntityAccessResponse
import com.credilink.dto.response.UserPermissionsResponse
import com.credilink.exception.ForbiddenException
import com.credilink.iam.PortfolioScopeManager
import com.credilink.permission.PermissionRegistry
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.UserRepository
import com.credilink.permission.ResponseShaper
import dev.mpofusindie.iam.service.PermissionResolverService
import dev.mpofusindie.iam.service.ScopeService
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.context.request.RequestContextHolder
import org.springframework.web.context.request.ServletRequestAttributes
import java.util.UUID

/**
 * Resolves permissions for the current user using IAM scoped RBAC.
 *
 * Builds a ResponseShaper from the user's resolved IAM permissions
 * within the current portfolio scope (from X-Portfolio-Id header).
 * If no scope is available, falls back to tenant-wide permissions.
 */
@Service
class StaffPermissionService(
    private val userRepository: UserRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val permissionResolverService: PermissionResolverService,
    private val scopeService: ScopeService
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
        // Resolve scope from current request's X-Portfolio-Id header
        val scopeId = resolveScopeFromRequest(tenantId)

        return try {
            val resolved = permissionResolverService.resolve(userId, tenantId, scopeId)

            // Build visibility map: if user has feature access → "full", otherwise → "none"
            val visibility = PermissionRegistry.ENTITIES.keys.associateWith { entity ->
                val feature = resolved.features[entity]
                if (feature?.access == true) "full" else "none"
            }
            ResponseShaper(visibility)
        } catch (e: Exception) {
            log.warn("Failed to resolve IAM permissions for user {} — falling back to full access: {}", userId, e.message)
            ResponseShaper.OWNER_BYPASS
        }
    }

    private fun resolveScopeFromRequest(tenantId: UUID): UUID? {
        val request = try {
            (RequestContextHolder.getRequestAttributes() as? ServletRequestAttributes)?.request
        } catch (_: Exception) { null } ?: return null

        val portfolioId = request.getHeader("X-Portfolio-Id") ?: return null
        val scope = scopeService.findByExternalId(tenantId, PortfolioScopeManager.SCOPE_TYPE, portfolioId)
        return scope?.id
    }

    @Deprecated("Use getResponseShaper instead", replaceWith = ReplaceWith("getResponseShaper(userId, tenantId, role)"))
    @Transactional(readOnly = true)
    fun getFieldMasker(userId: UUID, tenantId: UUID, role: String): ResponseShaper =
        getResponseShaper(userId, tenantId, role)

    /**
     * Get all group IDs a user belongs to.
     * Returns the portfolio role IDs for the current user.
     * Tasks assigned to a role (via assignedGroupId = portfolioRole.id) are visible
     * to all members with that role — they can see and claim them.
     */
    @Transactional(readOnly = true)
    fun getUserGroupIds(userId: UUID): List<UUID> {
        return portfolioMemberRepository.findByUserId(userId)
            .filter { it.status == "ACTIVE" || it.status == "ACCEPTED" }
            .mapNotNull { it.portfolioRole?.id }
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
