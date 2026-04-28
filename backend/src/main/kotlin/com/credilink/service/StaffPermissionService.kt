package com.credilink.service

import com.credilink.dto.response.EntityAccessResponse
import com.credilink.dto.response.UserPermissionsResponse
import com.credilink.exception.ForbiddenException
import com.credilink.iam.PortfolioScopeManager
import com.credilink.permission.PermissionRegistry
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.TenantRepository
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
    private val tenantRepository: TenantRepository,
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
        // OWNER (or tenant owner whose role resolved to a portfolio role) gets full access.
        // Case-insensitive — auth.role can be "OWNER" (IAM authority) or "Owner" (resolver).
        if (role.equals("OWNER", ignoreCase = true) || isTenantOwner(userId, tenantId)) {
            return UserPermissionsResponse(
                role = role,
                isFullAccess = true,
                staffGroupId = null,
                staffGroupName = null,
                featureAccess = FULL_ACCESS,
                fieldVisibility = FULL_VISIBILITY
            )
        }

        // Build feature access from the user's portfolio role permissions JSON.
        val portfolioId = extractPortfolioIdFromRequest()
        val membership = try {
            if (portfolioId != null) {
                portfolioMemberRepository.findByPortfolioIdAndUserIdWithRole(portfolioId, userId)
            } else {
                portfolioMemberRepository.findByUserIdWithRole(userId).firstOrNull()
            }
        } catch (_: Exception) { null }
        val rolePermissions = membership?.portfolioRole?.permissions
        if (rolePermissions != null) {
            val featureAccess = PermissionRegistry.ENTITIES.mapValues { (entityKey, _) ->
                @Suppress("UNCHECKED_CAST")
                val block = rolePermissions[entityKey] as? Map<String, Any>
                if (block == null || block["enabled"] != true) {
                    EntityAccessResponse(false, emptyList())
                } else {
                    val actions = (block["actions"] as? List<*>)?.filterIsInstance<String>() ?: emptyList()
                    EntityAccessResponse(true, actions)
                }
            }
            val visibility = featureAccess.mapValues { if (it.value.enabled) "full" else "none" }
            return UserPermissionsResponse(
                role = role,
                isFullAccess = false,
                staffGroupId = membership.portfolioRole?.id?.toString(),
                staffGroupName = membership.portfolioRole?.name,
                featureAccess = featureAccess,
                fieldVisibility = visibility
            )
        }

        log.debug("No portfolio role membership for user {} — returning no-access defaults", userId)
        return buildNoAccessResponse(role)
    }

    private fun isTenantOwner(userId: UUID, tenantId: UUID): Boolean = try {
        tenantRepository.findById(tenantId).orElse(null)?.ownerUserId == userId
    } catch (_: Exception) { false }

    /**
     * Check if a user has access to a specific entity action.
     *
     * Resolution order:
     *  1. role == "OWNER" → granted (IAM global owner).
     *  2. user is the tenant's owner (`tenant.ownerUserId == userId`) → granted.
     *     This covers the case where a tenant owner joins a portfolio with role "Admin"
     *     and the portfolio role wins over the IAM owner role in AuthContext.
     *  3. Look up the user's portfolio role permissions JSON (seeded by PortfolioRoleSeeder
     *     as `{ "<entity>": { "enabled": true, "actions": [...] } }`) and check membership.
     *  4. Fallback to IAM scoped RBAC resolver if no portfolio role membership matched.
     */
    @Transactional(readOnly = true)
    fun hasAccess(userId: UUID, tenantId: UUID, role: String, entity: String, action: String): Boolean {
        // Owner short-circuit — case-insensitive because the role string can come from two
        // sources with different casing: IAM authorities ("OWNER" after ROLE_ stripping) vs
        // the portfolio-role resolver which returns "Owner" (display-friendly).
        if (role.equals("OWNER", ignoreCase = true)) return true

        // Tenant-owner bypass — authoritative regardless of portfolio role string.
        try {
            val tenant = tenantRepository.findById(tenantId).orElse(null)
            if (tenant?.ownerUserId == userId) return true
        } catch (_: Exception) { /* fall through */ }

        // Portfolio role permissions JSON (set by PortfolioRoleSeeder).
        val portfolioId = extractPortfolioIdFromRequest()
        val membership = try {
            if (portfolioId != null) {
                portfolioMemberRepository.findByPortfolioIdAndUserIdWithRole(portfolioId, userId)
            } else {
                portfolioMemberRepository.findByUserIdWithRole(userId).firstOrNull()
            }
        } catch (_: Exception) { null }
        val rolePermissions = membership?.portfolioRole?.permissions
        if (rolePermissions != null) {
            @Suppress("UNCHECKED_CAST")
            val entityBlock = rolePermissions[entity] as? Map<String, Any>
            if (entityBlock != null && entityBlock["enabled"] == true) {
                val actions = entityBlock["actions"] as? List<*> ?: emptyList<Any>()
                if (actions.contains(action)) return true
            }
        }

        // Final fallback: IAM scoped RBAC resolver (mirrors getResponseShaper path).
        val scopeId = resolveScopeFromRequest(tenantId)
        return try {
            val resolved = permissionResolverService.resolve(userId, tenantId, scopeId)
            val feature = resolved.features[entity] ?: return false
            if (!feature.access) return false
            val allowed = feature.actions.crud + feature.actions.crossCutting + feature.actions.workflow
            allowed.contains(action)
        } catch (e: Exception) {
            log.warn("Failed to check IAM access for user {} on {}.{}: {}", userId, entity, action, e.message)
            false
        }
    }

    private fun extractPortfolioIdFromRequest(): UUID? {
        return try {
            val request = (RequestContextHolder.getRequestAttributes() as? ServletRequestAttributes)?.request
                ?: return null
            request.getHeader("X-Portfolio-Id")?.let { UUID.fromString(it) }
        } catch (_: Exception) { null }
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
        // Owner short-circuit — same logic as hasAccess. Without this, an Owner with no IAM
        // scoped role (the new model: Owners don't get a portfolio_member row) would resolve
        // to a "none" shaper and every list endpoint would mask all fields → empty list in UI.
        if (role.equals("OWNER", ignoreCase = true)) return ResponseShaper.OWNER_BYPASS
        try {
            val tenant = tenantRepository.findById(tenantId).orElse(null)
            if (tenant?.ownerUserId == userId) return ResponseShaper.OWNER_BYPASS
        } catch (_: Exception) { /* fall through */ }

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
