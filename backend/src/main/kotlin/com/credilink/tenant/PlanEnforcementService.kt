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
    fun checkCanCreatePortfolio(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val currentCount = portfolioRepository.countByTenantIdAndStatusNot(tenantId, PortfolioStatus.ARCHIVED)
        val maxPortfolios = plan.maxPortfolios ?: 1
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
        val currentCount = lenderRepository.countByTenantId(tenantId)
        if (currentCount >= plan.maxLenders!!) {
            throw PlanLimitExceededException(
                "Lender limit reached (${plan.maxLenders}). Upgrade your plan to add more lenders."
            )
        }
    }

    fun checkCanCreateLoan(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val currentCount = loanRepository.countByTenantIdAndStatusNot(tenantId, com.credilink.enums.LoanStatus.CLOSED)
        if (currentCount >= plan.maxLoans!!) {
            throw PlanLimitExceededException(
                "Active loan limit reached (${plan.maxLoans}). Upgrade your plan to add more loans."
            )
        }
    }

    fun checkCanInviteUser(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        // Count all users minus the owner (role field removed from User entity)
        val currentCount = (userRepository.countByTenantId(tenantId) - 1).coerceAtLeast(0)
        if (currentCount >= plan.maxUsers!!) {
            throw PlanLimitExceededException(
                "User limit reached (${plan.maxUsers}). Upgrade your plan to invite more users."
            )
        }
    }
}
