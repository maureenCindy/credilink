package com.credilink.tenant

import com.credilink.enums.PortfolioStatus
import com.credilink.exception.PlanLimitExceededException
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.SubscriptionPlanRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service
import java.util.UUID

@Service
class PlanEnforcementService(
    private val tenantRepository: TenantRepository,
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val lenderRepository: LenderRepository,
    private val loanRepository: LoanRepository,
    private val userRepository: UserRepository,
    private val portfolioRepository: PortfolioRepository
) {
    /** -1 means unlimited — skip the check */
    private fun isUnlimited(limit: Int): Boolean = limit < 0

    fun checkCanCreatePortfolio(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val maxPortfolios = plan.maxPortfolios
        if (isUnlimited(maxPortfolios)) return
        val currentCount = portfolioRepository.countByTenantIdAndStatusNot(tenantId, PortfolioStatus.ARCHIVED)
        if (currentCount >= maxPortfolios) {
            throw PlanLimitExceededException(
                "Portfolio limit reached ($maxPortfolios). Upgrade your plan to create more portfolios."
            )
        }
    }

    fun checkCanCreateLender(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val max = plan.maxLenders!!
        if (isUnlimited(max)) return
        val currentCount = lenderRepository.countByTenantId(tenantId)
        if (currentCount >= max) {
            throw PlanLimitExceededException(
                "Lender limit reached ($max). Upgrade your plan to add more lenders."
            )
        }
    }

    fun checkCanCreateLoan(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val max = plan.maxLoans!!
        if (isUnlimited(max)) return
        val currentCount = loanRepository.countByTenantIdAndStatusNot(tenantId, com.credilink.enums.LoanStatus.CLOSED)
        if (currentCount >= max) {
            throw PlanLimitExceededException(
                "Active loan limit reached ($max). Upgrade your plan to add more loans."
            )
        }
    }

    fun checkCanInviteUser(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val max = plan.maxUsers!!
        if (isUnlimited(max)) return
        val currentCount = (userRepository.countByTenantId(tenantId) - 1).coerceAtLeast(0)
        if (currentCount >= max) {
            throw PlanLimitExceededException(
                "User limit reached ($max). Upgrade your plan to invite more users."
            )
        }
    }
}
