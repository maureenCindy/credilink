package com.credilink.iam

import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.TenantRepository
import jakarta.annotation.PostConstruct
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Component
class PortfolioRoleResolverImpl(
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val tenantRepository: TenantRepository,
) : PortfolioRoleResolver {

    @PostConstruct
    fun init() {
        AuthContext.setResolver(this)
    }

    /**
     * Resolves the user's portfolio role. Tenant Owners short-circuit to "Owner" regardless of
     * whether they have a portfolio_member row — they get god-mode via StaffPermissionService
     * bypass and shouldn't be treated as a regular member of their own portfolio.
     *
     * For non-Owner users, looks up their portfolio_role.name in the relevant scope. Returns
     * null if no membership found, which lets AuthContext fall back to the IAM global role.
     */
    @Transactional(readOnly = true)
    override fun resolve(userId: UUID, portfolioId: UUID?): String? {
        return try {
            // Owner short-circuit. One indexed boolean check per auth resolve; covers the
            // no-portfolio-member case introduced when system portfolio roles were dropped.
            if (tenantRepository.existsByOwnerUserId(userId)) return "Owner"

            if (portfolioId != null) {
                portfolioMemberRepository.findByPortfolioIdAndUserIdWithRole(portfolioId, userId)
                    ?.portfolioRole?.name
            } else {
                portfolioMemberRepository.findByUserIdWithRole(userId)
                    .firstOrNull()?.portfolioRole?.name
            }
        } catch (_: Exception) {
            null // Fallback to IAM role
        }
    }
}
