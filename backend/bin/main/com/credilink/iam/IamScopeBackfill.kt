package com.credilink.iam

import com.credilink.repository.PortfolioRepository
import jakarta.persistence.EntityManager
import org.slf4j.LoggerFactory
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Component
import org.springframework.transaction.support.TransactionTemplate
import java.util.UUID

/**
 * One-time backfill: creates IAM scopes and scoped role assignments
 * for existing portfolios that were created before IAM v1.3.0.
 *
 * Uses TransactionTemplate for programmatic transactions to avoid
 * Spring proxy self-call issues with @Transactional.
 */
@Component
class IamScopeBackfill(
    private val portfolioRepository: PortfolioRepository,
    private val scopeManager: PortfolioScopeManager,
    private val entityManager: EntityManager,
    private val txTemplate: TransactionTemplate
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @EventListener(ApplicationReadyEvent::class)
    fun backfill() {
        try {
            // Load portfolio + member data in one transaction with eager joins
            val portfolioData = txTemplate.execute {
                @Suppress("SqlResolve")
                // Pull iam_role_name directly — that's now the stable identifier the scope
                // manager uses to assign scoped roles. The display name (pr.name) is irrelevant
                // for IAM grants and only kept for logging.
                val results = entityManager.createNativeQuery(
                    """
                    SELECT p.id, p.tenant_id, p.name, pm.user_id, pr.iam_role_name
                    FROM portfolios p
                    JOIN portfolio_members pm ON pm.portfolio_id = p.id
                    JOIN portfolio_roles pr ON pr.id = pm.portfolio_role_id
                    """
                ).resultList

                results.map { row ->
                    val r = row as Array<*>
                    PortfolioMemberRow(
                        portfolioId = r[0] as UUID,
                        tenantId = r[1] as UUID,
                        portfolioName = r[2] as? String ?: "Portfolio",
                        userId = r[3] as UUID,
                        roleName = r[4] as? String ?: PortfolioScopeManager.LEGACY_LOAN_OFFICER_IAM_NAME
                    )
                }
            } ?: return

            if (portfolioData.isEmpty()) return

            val tenants = portfolioData.map { it.tenantId }.distinct()
            val portfolios = portfolioData.map { Triple(it.tenantId, it.portfolioId, it.portfolioName) }.distinct()

            log.info("IAM scope backfill: {} tenants, {} portfolios, {} members",
                tenants.size, portfolios.size, portfolioData.size)

            // Ensure roles per tenant
            for (tenantId in tenants) {
                try {
                    txTemplate.execute { scopeManager.ensureRoles(tenantId) }
                } catch (e: Exception) {
                    log.warn("Backfill: roles for tenant {} failed — {}", tenantId, e.message)
                }
            }

            // Ensure scopes per portfolio
            for ((tenantId, portfolioId, name) in portfolios) {
                try {
                    txTemplate.execute { scopeManager.ensureScope(tenantId, portfolioId, name) }
                } catch (e: Exception) {
                    log.debug("Backfill: scope for portfolio {} — {}", portfolioId, e.message)
                }
            }

            // Assign scoped roles per member
            for (row in portfolioData) {
                try {
                    txTemplate.execute {
                        scopeManager.assignScopedRole(row.tenantId, row.portfolioId, row.userId, row.roleName)
                    }
                } catch (e: Exception) {
                    log.warn("Backfill: member {} role {} failed — {}", row.userId, row.roleName, e.message)
                }
            }

            log.info("IAM scope backfill complete")
        } catch (e: Exception) {
            log.warn("IAM scope backfill failed — will retry on next restart: {}", e.message)
        }
    }

    private data class PortfolioMemberRow(
        val portfolioId: UUID,
        val tenantId: UUID,
        val portfolioName: String,
        val userId: UUID,
        val roleName: String
    )
}
