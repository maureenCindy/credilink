package com.credilink.service

import com.credilink.entity.SubscriptionPlan
import com.credilink.entity.Tenant
import com.credilink.enums.LoanStatus
import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import com.credilink.exception.PlanLimitExceededException
import com.credilink.repository.*
import com.credilink.tenant.PlanEnforcementService
import io.mockk.every
import io.mockk.impl.annotations.InjectMockKs
import io.mockk.impl.annotations.MockK
import io.mockk.junit5.MockKExtension
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.util.*

@ExtendWith(MockKExtension::class)
class PlanEnforcementTest {

    @MockK
    lateinit var tenantRepository: TenantRepository

    @MockK
    lateinit var subscriptionPlanRepository: SubscriptionPlanRepository

    @MockK
    lateinit var investorRepository: InvestorRepository

    @MockK
    lateinit var loanRepository: LoanRepository

    @MockK
    lateinit var userRepository: UserRepository

    @InjectMockKs
    lateinit var planEnforcementService: PlanEnforcementService

    private val tenantId: UUID = UUID.randomUUID()

    private fun setupTenantAndPlan(maxInvestors: Int = 50, maxLoans: Int = 100, maxUsers: Int = 5) {
        val tenant = Tenant().apply {
            id = tenantId
            name = "Test Org"
            slug = "test-org"
            subscriptionTier = SubscriptionTier.STARTER
            status = TenantStatus.ACTIVE
        }
        val plan = SubscriptionPlan().apply {
            tier = SubscriptionTier.STARTER
            this.maxInvestors = maxInvestors
            this.maxLoans = maxLoans
            this.maxUsers = maxUsers
        }

        every { tenantRepository.findById(tenantId) } returns Optional.of(tenant)
        every { subscriptionPlanRepository.findByTier(SubscriptionTier.STARTER) } returns plan
    }

    @Test
    fun `checkCanCreateInvestor when under limit does not throw`() {
        setupTenantAndPlan(maxInvestors = 50)
        every { investorRepository.countByTenantId(tenantId) } returns 10L

        assertDoesNotThrow { planEnforcementService.checkCanCreateInvestor(tenantId) }
    }

    @Test
    fun `checkCanCreateInvestor when at limit throws PlanLimitExceededException`() {
        setupTenantAndPlan(maxInvestors = 50)
        every { investorRepository.countByTenantId(tenantId) } returns 50L

        val exception = assertThrows(PlanLimitExceededException::class.java) {
            planEnforcementService.checkCanCreateInvestor(tenantId)
        }
        assertTrue(exception.message!!.contains("Investor limit reached"))
    }

    @Test
    fun `checkCanCreateLoan when under limit does not throw`() {
        setupTenantAndPlan(maxLoans = 100)
        every { loanRepository.countByTenantIdAndStatusNot(tenantId, LoanStatus.CLOSED) } returns 50L

        assertDoesNotThrow { planEnforcementService.checkCanCreateLoan(tenantId) }
    }

    @Test
    fun `checkCanCreateLoan when at limit throws PlanLimitExceededException`() {
        setupTenantAndPlan(maxLoans = 100)
        every { loanRepository.countByTenantIdAndStatusNot(tenantId, LoanStatus.CLOSED) } returns 100L

        val exception = assertThrows(PlanLimitExceededException::class.java) {
            planEnforcementService.checkCanCreateLoan(tenantId)
        }
        assertTrue(exception.message!!.contains("Active loan limit reached"))
    }

    @Test
    fun `checkCanInviteUser when under limit does not throw`() {
        setupTenantAndPlan(maxUsers = 5)
        every { userRepository.countByTenantId(tenantId) } returns 3L

        assertDoesNotThrow { planEnforcementService.checkCanInviteUser(tenantId) }
    }

    @Test
    fun `checkCanInviteUser when at limit throws PlanLimitExceededException`() {
        setupTenantAndPlan(maxUsers = 5)
        every { userRepository.countByTenantId(tenantId) } returns 5L

        val exception = assertThrows(PlanLimitExceededException::class.java) {
            planEnforcementService.checkCanInviteUser(tenantId)
        }
        assertTrue(exception.message!!.contains("User limit reached"))
    }
}
