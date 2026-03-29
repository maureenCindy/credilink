package com.credilink.iam

import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.PortfolioRepository
import org.slf4j.LoggerFactory
import org.springframework.boot.context.event.ApplicationReadyEvent
import org.springframework.context.event.EventListener
import org.springframework.stereotype.Component

/**
 * One-time backfill: creates IAM scopes and scoped role assignments
 * for existing portfolios that were created before IAM v1.3.0.
 *
 * Runs on application startup. Idempotent — safe to run multiple times.
 */
@Component
class IamScopeBackfill(
    private val portfolioRepository: PortfolioRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val scopeManager: PortfolioScopeManager
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @EventListener(ApplicationReadyEvent::class)
    fun backfill() {
        try {
            val portfolios = portfolioRepository.findAll()
            if (portfolios.isEmpty()) return

            log.info("IAM scope backfill: checking {} portfolios", portfolios.size)

            for (portfolio in portfolios) {
                val tenantId = portfolio.tenantId ?: continue
                val portfolioId = portfolio.id ?: continue

                // Ensure IAM roles exist for this tenant
                scopeManager.ensureRoles(tenantId)

                // Ensure IAM scope exists for this portfolio
                scopeManager.ensureScope(tenantId, portfolioId, portfolio.name ?: "Portfolio")

                // Ensure all existing members have scoped role assignments
                val members = portfolioMemberRepository.findByPortfolioId(portfolioId)
                for (member in members) {
                    val roleName = member.portfolioRole?.name ?: continue
                    val userId = member.userId ?: continue
                    try {
                        scopeManager.assignScopedRole(tenantId, portfolioId, userId, roleName)
                    } catch (e: Exception) {
                        log.debug("Backfill: skipping member {} role {} — {}", userId, roleName, e.message)
                    }
                }
            }

            log.info("IAM scope backfill complete: {} portfolios processed", portfolios.size)
        } catch (e: Exception) {
            log.warn("IAM scope backfill failed — will retry on next restart: {}", e.message)
        }
    }
}
