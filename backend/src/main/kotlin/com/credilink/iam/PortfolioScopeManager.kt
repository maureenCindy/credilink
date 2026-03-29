package com.credilink.iam

import dev.mpofusindie.iam.dto.CreateRoleRequest
import dev.mpofusindie.iam.service.RoleService
import dev.mpofusindie.iam.service.ScopeService
import dev.mpofusindie.iam.model.Scope
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * Bridges RepayIntel portfolios ↔ IAM scopes.
 *
 * - Creates an IAM scope when a portfolio is created
 * - Creates IAM roles per tenant (once) for the 5 system portfolio roles
 * - Assigns/removes scoped roles when portfolio membership changes
 *
 * This is the single integration point between RepayIntel's domain
 * and IAM's scoped RBAC. When a portfolio member is assigned "Finance",
 * we look up the IAM role named "portfolio-finance" and assign it
 * within the portfolio's IAM scope.
 */
@Service
class PortfolioScopeManager(
    private val scopeService: ScopeService,
    private val roleService: RoleService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        const val SCOPE_TYPE = "portfolio"

        /** Maps RepayIntel portfolio role names → IAM role names */
        val ROLE_MAP = mapOf(
            "Admin" to "portfolio-admin",
            "Finance" to "portfolio-finance",
            "Loan Officer" to "portfolio-loan-officer",
            "Auditor" to "portfolio-auditor",
            "Viewer" to "portfolio-viewer"
        )
    }

    /**
     * Creates an IAM scope for a portfolio.
     * Idempotent — returns existing scope if already created.
     */
    @Transactional
    fun ensureScope(tenantId: UUID, portfolioId: UUID, portfolioName: String): Scope {
        val existing = scopeService.findByExternalId(tenantId, SCOPE_TYPE, portfolioId.toString())
        if (existing != null) return existing

        val scope = scopeService.createScope(tenantId, SCOPE_TYPE, portfolioId.toString(), portfolioName)
        log.info("Created IAM scope for portfolio {} (scope={})", portfolioId, scope.id)
        return scope
    }

    /**
     * Ensures the 5 system IAM roles exist for a tenant.
     * Idempotent — skips roles that already exist.
     */
    @Transactional
    fun ensureRoles(tenantId: UUID) {
        for ((_, iamRoleName) in ROLE_MAP) {
            try {
                roleService.create(tenantId, CreateRoleRequest(
                    name = iamRoleName,
                    description = "Portfolio role: $iamRoleName"
                ))
                log.info("Created IAM role '{}' for tenant {}", iamRoleName, tenantId)
            } catch (e: Exception) {
                // DuplicateEntityException means it already exists — skip
                if (e.message?.contains("already exists") == true || e.javaClass.simpleName.contains("Duplicate")) {
                    log.debug("IAM role '{}' already exists for tenant {}", iamRoleName, tenantId)
                } else {
                    throw e
                }
            }
        }
    }

    /**
     * Assigns a portfolio role to a user within a portfolio's IAM scope.
     */
    @Transactional
    fun assignScopedRole(tenantId: UUID, portfolioId: UUID, userId: UUID, portfolioRoleName: String) {
        val iamRoleName = ROLE_MAP[portfolioRoleName]
            ?: throw IllegalArgumentException("Unknown portfolio role: $portfolioRoleName")

        val scope = scopeService.findByExternalId(tenantId, SCOPE_TYPE, portfolioId.toString())
            ?: throw IllegalStateException("No IAM scope found for portfolio $portfolioId")

        val role = findIamRoleByName(tenantId, iamRoleName)
            ?: throw IllegalStateException("IAM role '$iamRoleName' not found for tenant $tenantId")

        try {
            scopeService.assignRoleInScope(userId, role.id!!, scope.id!!)
            log.info("Assigned IAM role '{}' to user {} in scope {} (portfolio={})", iamRoleName, userId, scope.id, portfolioId)
        } catch (e: Exception) {
            // Already assigned — idempotent
            if (e.message?.contains("already") == true || e.message?.contains("duplicate") == true) {
                log.debug("User {} already has role '{}' in scope {}", userId, iamRoleName, scope.id)
            } else {
                throw e
            }
        }
    }

    /**
     * Removes a user's scoped role assignment.
     */
    @Transactional
    fun removeScopedRole(tenantId: UUID, portfolioId: UUID, userId: UUID, portfolioRoleName: String) {
        val iamRoleName = ROLE_MAP[portfolioRoleName] ?: return

        val scope = scopeService.findByExternalId(tenantId, SCOPE_TYPE, portfolioId.toString()) ?: return

        val role = findIamRoleByName(tenantId, iamRoleName) ?: return

        try {
            scopeService.removeRoleFromScope(userId, role.id!!, scope.id!!)
            log.info("Removed IAM role '{}' from user {} in scope {}", iamRoleName, userId, scope.id)
        } catch (e: Exception) {
            log.warn("Failed to remove scoped role: {}", e.message)
        }
    }

    /**
     * Reassigns a user's scoped role (remove old, assign new).
     */
    @Transactional
    fun reassignScopedRole(tenantId: UUID, portfolioId: UUID, userId: UUID, oldRoleName: String, newRoleName: String) {
        removeScopedRole(tenantId, portfolioId, userId, oldRoleName)
        assignScopedRole(tenantId, portfolioId, userId, newRoleName)
    }

    private fun findIamRoleByName(tenantId: UUID, name: String): dev.mpofusindie.iam.model.Role? {
        return try {
            // Use RoleService to find by tenant + name
            val roles = roleService.findAllByTenantId(tenantId, org.springframework.data.domain.Pageable.unpaged())
            roles.content.find { it.name == name }
        } catch (e: Exception) {
            log.warn("Failed to find IAM role '{}': {}", name, e.message)
            null
        }
    }
}
