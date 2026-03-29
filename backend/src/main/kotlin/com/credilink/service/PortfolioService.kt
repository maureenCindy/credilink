package com.credilink.service

import com.credilink.entity.Portfolio
import com.credilink.entity.PortfolioMember
import com.credilink.enums.PortfolioStatus
import com.credilink.enums.PortfolioType
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.tenant.PlanEnforcementService
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class PortfolioService(
    private val portfolioRepository: PortfolioRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val portfolioRoleSeeder: PortfolioRoleSeeder,
    private val reminderRuleSeeder: ReminderRuleSeeder,
    private val lifecycleStageService: LifecycleStageService,
    private val taskAutomationService: TaskAutomationService,
    private val portfolioScopeManager: com.credilink.iam.PortfolioScopeManager,
    private val planEnforcementService: PlanEnforcementService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getUserPortfolios(userId: UUID): List<Portfolio> {
        val memberships = portfolioMemberRepository.findByUserId(userId)
        val portfolioIds = memberships.map { it.portfolio?.id!! }
        return portfolioRepository.findAllById(portfolioIds)
            .filter { it.status == PortfolioStatus.ACTIVE }
    }

    @Transactional(readOnly = true)
    fun getPortfolio(portfolioId: UUID, tenantId: UUID): Portfolio {
        return portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
    }

    @Transactional
    fun createPortfolio(
        tenantId: UUID,
        ownerId: UUID,
        name: String,
        description: String? = null,
        defaultCurrency: String = "USD",
        portfolioType: PortfolioType? = null
    ): Portfolio {
        planEnforcementService.checkCanCreatePortfolio(tenantId)

        val portfolio = Portfolio().apply {
            this.tenantId = tenantId
            this.ownerId = ownerId
            this.name = name
            this.description = description
            this.defaultCurrency = defaultCurrency
            this.portfolioType = portfolioType
        }
        val saved = portfolioRepository.save(portfolio)

        // Seed system roles and assign Admin to the creator
        val adminRole = portfolioRoleSeeder.seedSystemRoles(saved)
        val member = PortfolioMember().apply {
            this.portfolio = saved
            this.userId = ownerId
            this.portfolioRole = adminRole
        }
        portfolioMemberRepository.save(member)
        reminderRuleSeeder.seedDefaults(saved)
        lifecycleStageService.seedDefaults(saved)
        taskAutomationService.seedDefaults(saved)

        // IAM scoped RBAC: create scope + ensure roles + assign admin
        portfolioScopeManager.ensureRoles(tenantId)
        portfolioScopeManager.ensureScope(tenantId, saved.id!!, name)
        portfolioScopeManager.assignScopedRole(tenantId, saved.id!!, ownerId, "Admin")

        log.info("Created portfolio '{}' for tenant {} by user {}", name, tenantId, ownerId)
        return saved
    }

    /**
     * Creates the default sample portfolio for new signups.
     */
    @Transactional
    fun createDefaultPortfolio(tenantId: UUID, ownerId: UUID, ownerName: String): Portfolio {
        val portfolio = Portfolio().apply {
            this.tenantId = tenantId
            this.ownerId = ownerId
            this.name = "Sample Portfolio"
            this.description = "Explore features with demo data, then create your own portfolio."
            this.isSample = true
        }
        val saved = portfolioRepository.save(portfolio)

        val adminRole = portfolioRoleSeeder.seedSystemRoles(saved)
        val member = PortfolioMember().apply {
            this.portfolio = saved
            this.userId = ownerId
            this.portfolioRole = adminRole
        }
        portfolioMemberRepository.save(member)
        reminderRuleSeeder.seedDefaults(saved)
        lifecycleStageService.seedDefaults(saved)
        taskAutomationService.seedDefaults(saved)

        // IAM scoped RBAC: create scope + ensure roles + assign admin
        portfolioScopeManager.ensureRoles(tenantId)
        portfolioScopeManager.ensureScope(tenantId, saved.id!!, "Sample Portfolio")
        portfolioScopeManager.assignScopedRole(tenantId, saved.id!!, ownerId, "Admin")

        log.info("Created default sample portfolio for user {}", ownerId)
        return saved
    }

    @Transactional
    fun updatePortfolio(portfolioId: UUID, tenantId: UUID, name: String?, description: String?, defaultCurrency: String?): Portfolio {
        val portfolio = getPortfolio(portfolioId, tenantId)
        name?.let { portfolio.name = it }
        description?.let { portfolio.description = it }
        defaultCurrency?.let { portfolio.defaultCurrency = it }
        return portfolioRepository.save(portfolio)
    }

    @Transactional
    fun archivePortfolio(portfolioId: UUID, tenantId: UUID): Portfolio {
        val portfolio = getPortfolio(portfolioId, tenantId)
        portfolio.status = PortfolioStatus.ARCHIVED
        log.info("Archived portfolio '{}' in tenant {}", portfolio.name, tenantId)
        return portfolioRepository.save(portfolio)
    }

    @Transactional
    fun deletePortfolio(portfolioId: UUID, tenantId: UUID) {
        val portfolio = getPortfolio(portfolioId, tenantId)
        portfolioRepository.delete(portfolio)
        log.info("Deleted portfolio '{}' in tenant {}", portfolio.name, tenantId)
    }
}
