package com.credilink.tenant

import com.credilink.exception.PlanLimitExceededException
import com.credilink.repository.InvestorRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.SubscriptionPlanRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service
import java.util.UUID

@Service
class PlanEnforcementService(
    private val tenantRepository: TenantRepository,
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val investorRepository: InvestorRepository,
    private val loanRepository: LoanRepository,
    private val userRepository: UserRepository
) {
    fun checkCanCreateInvestor(tenantId: UUID) {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val plan = subscriptionPlanRepository.findByTier(tenant.subscriptionTier)
            ?: throw IllegalStateException("No plan found for tier ${tenant.subscriptionTier}")
        val currentCount = investorRepository.countByTenantId(tenantId)
        if (currentCount >= plan.maxInvestors!!) {
            throw PlanLimitExceededException(
                "Investor limit reached (${plan.maxInvestors}). Upgrade your plan to add more investors."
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
        val currentCount = userRepository.countByTenantIdAndRoleNot(tenantId, com.credilink.enums.Role.OWNER)
        if (currentCount >= plan.maxUsers!!) {
            throw PlanLimitExceededException(
                "User limit reached (${plan.maxUsers}). Upgrade your plan to invite more users."
            )
        }
    }
}
