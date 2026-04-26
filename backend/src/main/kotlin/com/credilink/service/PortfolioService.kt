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
    private val loanProductSeeder: LoanProductSeeder,
    private val portfolioScopeManager: com.credilink.iam.PortfolioScopeManager,
    private val planEnforcementService: PlanEnforcementService,
    private val portfolioBudgetHistoryRepository: com.credilink.repository.PortfolioBudgetHistoryRepository,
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
        timezone: String = "UTC",
        fiscalYearStartMonth: Int = 1,
        dateFormat: String = "DD/MM/YYYY",
        incomeAllocationRatio: java.math.BigDecimal = java.math.BigDecimal("1.0"),
        expenseAllocationRatio: java.math.BigDecimal = java.math.BigDecimal("0.0"),
        portfolioType: PortfolioType? = null
    ): Portfolio {
        planEnforcementService.checkCanCreatePortfolio(tenantId)

        val portfolio = Portfolio().apply {
            this.tenantId = tenantId
            this.ownerId = ownerId
            this.name = name
            this.description = description
            this.defaultCurrency = defaultCurrency
            this.timezone = timezone
            this.fiscalYearStartMonth = fiscalYearStartMonth.coerceIn(1, 12)
            this.dateFormat = dateFormat
            this.incomeAllocationRatio = incomeAllocationRatio
            this.expenseAllocationRatio = expenseAllocationRatio
            this.portfolioType = portfolioType
        }
        val saved = portfolioRepository.save(portfolio)

        // Seed system roles and assign Admin to the creator
        val adminRole = portfolioRoleSeeder.seedSystemRoles(saved)
        val member = PortfolioMember().apply {
            this.portfolio = saved
            this.userId = ownerId
            this.portfolioRole = adminRole
            this.status = "ACTIVE"
        }
        portfolioMemberRepository.save(member)
        reminderRuleSeeder.seedDefaults(saved)
        lifecycleStageService.seedDefaults(saved)
        taskAutomationService.seedDefaults(saved)
        loanProductSeeder.seedDefaults(saved)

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
        loanProductSeeder.seedDefaults(saved)

        // IAM scoped RBAC handled by IamScopeBackfill on startup
        log.info("Created default sample portfolio for user {}", ownerId)
        return saved
    }

    @Transactional
    fun updatePortfolio(
        portfolioId: UUID,
        tenantId: UUID,
        name: String?,
        description: String?,
        brandColor: String? = null,
        logoUrl: String? = null,
        benchmarkRate: java.math.BigDecimal? = null,
        incomeAllocationRatio: java.math.BigDecimal? = null,
        expenseAllocationRatio: java.math.BigDecimal? = null,
        requiredApprovers: Int? = null,
        enforceMakerChecker: Boolean? = null,
        eligibleApproverRoles: List<String>? = null,
    ): Portfolio {
        val portfolio = getPortfolio(portfolioId, tenantId)
        name?.let { portfolio.name = it }
        description?.let { portfolio.description = it }
        brandColor?.let { portfolio.brandColor = it }
        logoUrl?.let { portfolio.logoUrl = it }
        requiredApprovers?.let {
            if (it < 0 || it > 5) throw com.credilink.exception.BadRequestException("Required approvers must be between 0 and 5")
            portfolio.requiredApprovers = it
        }
        enforceMakerChecker?.let { portfolio.enforceMakerChecker = it }
        eligibleApproverRoles?.let {
            if (it.isEmpty()) throw com.credilink.exception.BadRequestException("At least one eligible role is required")
            portfolio.eligibleApproverRoles = it
        }

        // Snapshot budget allocation before updating (if budget fields are changing)
        if (benchmarkRate != null || incomeAllocationRatio != null || expenseAllocationRatio != null) {
            portfolioBudgetHistoryRepository.save(com.credilink.entity.PortfolioBudgetHistory().apply {
                this.portfolioId = portfolioId
                this.tenantId = tenantId
                this.incomeAllocationRatio = portfolio.incomeAllocationRatio
                this.expenseAllocationRatio = portfolio.expenseAllocationRatio
                this.benchmarkRate = portfolio.benchmarkRate
            })
        }

        benchmarkRate?.let { portfolio.benchmarkRate = it }
        incomeAllocationRatio?.let { newRatio ->
            // Validate total income allocation across all portfolios won't exceed 100%
            val othersTotal = portfolioRepository.sumIncomeAllocationExcluding(
                tenantId, com.credilink.enums.PortfolioStatus.ARCHIVED, portfolioId
            )
            val newTotal = othersTotal.add(newRatio)
            if (newTotal > java.math.BigDecimal.ONE) {
                val available = java.math.BigDecimal.ONE.subtract(othersTotal)
                throw com.credilink.exception.BadRequestException(
                    "Income allocation would total ${newTotal.multiply(java.math.BigDecimal(100)).toInt()}%. " +
                    "Only ${available.multiply(java.math.BigDecimal(100)).toInt()}% is available."
                )
            }
            portfolio.incomeAllocationRatio = newRatio
        }
        expenseAllocationRatio?.let { portfolio.expenseAllocationRatio = it }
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
