package com.credilink.service

import com.credilink.entity.Portfolio
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import java.util.UUID

/**
 * Seeds two starter roles when a portfolio is created:
 *
 *  - **Admin** — owner-equivalent. Full access to every resource × every action × every field.
 *    Mirrors what the tenant Owner can do, but is assignable to non-Owner team members
 *    (operations leads, co-founders). The Owner still has god-mode via the tenant bypass and
 *    doesn't need this role themselves.
 *  - **Loan Officer** — pre-baked separation-of-duties template. Originates loans, manages
 *    lenders, can't move money (no `payments:Record Payment`).
 *
 * Both roles are non-system (`isSystem = false`), so the Owner can rename, edit, or delete
 * either of them from the Roles tab post-creation. The seeding exists purely so a new
 * portfolio is *immediately usable* — without at least one role, invite-member fails (empty
 * dropdown) and approvals dead-end (the default `eligibleApproverRoles=["Admin"]` references
 * a name that doesn't exist).
 *
 * Asking for role config during the create-portfolio stepper was rejected: a new tenant
 * hasn't met their team or learned the app yet, so they can't make meaningful RBAC decisions.
 * Sensible defaults + a "Customize roles" link in Portfolio Settings is the right balance.
 */
@Service
class PortfolioRoleSeeder(
    private val portfolioRoleService: PortfolioRoleService,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun seedDefaults(portfolio: Portfolio, tenantId: UUID) {
        val portfolioId = portfolio.id ?: run {
            log.warn("Cannot seed roles for portfolio with null id (tenant {})", tenantId)
            return
        }

        runCatching {
            portfolioRoleService.createRole(
                portfolioId = portfolioId,
                tenantId = tenantId,
                request = CreateRoleRequest(
                    name = "Admin",
                    description = "Full access. Owner-equivalent — manages all loans, lenders, payments, settings, and members. Editable.",
                    permissions = buildAdminPermissions(),
                ),
            )
        }.onFailure { e ->
            // Best-effort: a duplicate-name collision (unlikely on a fresh portfolio but
            // possible if the Owner re-runs setup) shouldn't block the rest of seeding.
            log.warn("Failed to seed Admin role for portfolio {}: {}", portfolioId, e.message)
        }

        runCatching {
            portfolioRoleService.createRole(
                portfolioId = portfolioId,
                tenantId = tenantId,
                request = CreateRoleRequest(
                    name = StarterRoleTemplates.LOAN_OFFICER.name,
                    description = StarterRoleTemplates.LOAN_OFFICER.description,
                    templateKey = StarterRoleTemplates.LOAN_OFFICER.key,
                ),
            )
        }.onFailure { e ->
            log.warn("Failed to seed Loan Officer role for portfolio {}: {}", portfolioId, e.message)
        }

        log.info("Seeded default roles (Admin + Loan Officer) for portfolio {}", portfolioId)
    }

    /**
     * Builds the Admin permission JSON from `RESOURCE_SCHEMA` so the seed stays in lockstep
     * as new resources, actions, or fields are added — no static map to drift out of sync.
     * Every resource enabled, every action listed, every field at "visible".
     */
    private fun buildAdminPermissions(): Map<String, Any> {
        return PortfolioRoleService.RESOURCE_SCHEMA.associate { res ->
            res.key to mapOf(
                "enabled" to true,
                "actions" to res.actions.map { it.label },
                "fieldVisibility" to res.fields.associate { it.key to "visible" },
            )
        }
    }
}
