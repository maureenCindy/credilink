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
    private val portfolioRoleRepository: com.credilink.repository.PortfolioRoleRepository,
    private val tenantRepository: com.credilink.repository.TenantRepository,
    private val notificationSubscriptionSeeder: NotificationSubscriptionSeeder,
    private val lifecycleStageService: LifecycleStageService,
    private val taskAutomationService: TaskAutomationService,
    private val loanProductSeeder: LoanProductSeeder,
    private val portfolioRoleSeeder: PortfolioRoleSeeder,
    private val portfolioScopeManager: com.credilink.iam.PortfolioScopeManager,
    private val planEnforcementService: PlanEnforcementService,
    private val portfolioBudgetHistoryRepository: com.credilink.repository.PortfolioBudgetHistoryRepository,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    companion object {
        /** Member statuses considered NOT active for approver-pool purposes — case-insensitive match. */
        private val INACTIVE_MEMBER_STATUSES = setOf("pending", "suspended")
    }

    /**
     * True if the user owns any tenant that has at least one active portfolio.
     * Used by /login-destination so Owners route to the dashboard even when they have no
     * portfolio_member row (the legacy auto-Admin assignment was removed).
     */
    @Transactional(readOnly = true)
    fun userOwnsAnyPortfolio(userId: UUID): Boolean {
        return tenantRepository.findByOwnerUserId(userId).any { tenant ->
            tenant.id?.let { portfolioRepository.findByTenantIdAndStatus(it, PortfolioStatus.ACTIVE).isNotEmpty() } ?: false
        }
    }

    @Transactional(readOnly = true)
    fun getUserPortfolios(userId: UUID): List<Portfolio> {
        // Tenant Owners see every active portfolio in their tenant — they have god-mode via
        // StaffPermissionService bypass and don't need a portfolio_member row to access their
        // own portfolios. Non-owner members are listed via portfolio_members. Union + dedupe.
        val ownedPortfolios = tenantRepository.findByOwnerUserId(userId)
            .flatMap { tenant -> tenant.id?.let { portfolioRepository.findByTenantIdAndStatus(it, PortfolioStatus.ACTIVE) } ?: emptyList() }

        val memberships = portfolioMemberRepository.findByUserId(userId)
        val membershipPortfolios = portfolioRepository.findAllById(memberships.mapNotNull { it.portfolio?.id })
            .filter { it.status == PortfolioStatus.ACTIVE }

        return (ownedPortfolios + membershipPortfolios).distinctBy { it.id }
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
        portfolioType: PortfolioType? = null,
        benchmarkRate: java.math.BigDecimal? = null,
    ): Portfolio {
        planEnforcementService.checkCanCreatePortfolio(tenantId)

        // Cap check: total income allocation across all the tenant's non-archived portfolios
        // can't exceed 100%. Without this, a user creates portfolio #2 with the default 100%
        // allocation, the row inserts cleanly, and the next *update* (where the cap IS enforced)
        // returns "Only 0% is available." Apply the same cap on create — clamp the requested
        // ratio to whatever's left, instead of failing outright.
        val othersIncomeTotal = portfolioRepository.sumIncomeAllocation(
            tenantId, com.credilink.enums.PortfolioStatus.ARCHIVED
        )
        val incomeRoom = java.math.BigDecimal.ONE.subtract(othersIncomeTotal).max(java.math.BigDecimal.ZERO)
        val effectiveIncomeRatio = incomeAllocationRatio.min(incomeRoom)

        val portfolio = Portfolio().apply {
            this.tenantId = tenantId
            this.ownerId = ownerId
            this.name = name
            this.description = description
            this.defaultCurrency = defaultCurrency
            this.timezone = timezone
            this.fiscalYearStartMonth = fiscalYearStartMonth.coerceIn(1, 12)
            this.dateFormat = dateFormat
            this.incomeAllocationRatio = effectiveIncomeRatio
            this.expenseAllocationRatio = expenseAllocationRatio
            this.portfolioType = portfolioType
            // Optional at creation time; can be set later from Portfolio Settings →
            // Budget Allocation. Drives the loan-calculator verdict (rates above this
            // benchmark show as "high cost").
            this.benchmarkRate = benchmarkRate
        }
        val saved = portfolioRepository.save(portfolio)

        // Seed default workflow + RBAC. Order matters only between role-seeder and any
        // future seeder that references a role by name (none today). All best-effort —
        // a failed seeder logs and continues.
        notificationSubscriptionSeeder.seedDefaults(saved)
        lifecycleStageService.seedDefaults(saved)
        taskAutomationService.seedDefaults(saved)
        loanProductSeeder.seedDefaults(saved)
        // Roles must seed AFTER IAM scope creation, which happens during portfolioRepository.save
        // via the @PostPersist hook on Portfolio (creates the iam_scope row). Seeding before that
        // would race the IAM-companion-role insert in PortfolioRoleService.createRole.
        portfolioRoleSeeder.seedDefaults(saved, tenantId)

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

        // No portfolio_member row for the creator — they're the tenant Owner with god-mode via bypass.
        notificationSubscriptionSeeder.seedDefaults(saved)
        lifecycleStageService.seedDefaults(saved)
        taskAutomationService.seedDefaults(saved)
        loanProductSeeder.seedDefaults(saved)
        portfolioRoleSeeder.seedDefaults(saved, tenantId)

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
        defaultCurrency: String? = null,
        timezone: String? = null,
        fiscalYearStartMonth: Int? = null,
        dateFormat: String? = null,
    ): Portfolio {
        val portfolio = getPortfolio(portfolioId, tenantId)
        name?.let { portfolio.name = it }
        description?.let { portfolio.description = it }
        brandColor?.let { portfolio.brandColor = it }
        logoUrl?.let { portfolio.logoUrl = it }
        defaultCurrency?.let { portfolio.defaultCurrency = it }
        timezone?.let { portfolio.timezone = it }
        fiscalYearStartMonth?.let {
            if (it < 1 || it > 12) throw com.credilink.exception.BadRequestException("Fiscal year start month must be between 1 and 12")
            portfolio.fiscalYearStartMonth = it
        }
        dateFormat?.let { portfolio.dateFormat = it }
        requiredApprovers?.let {
            if (it < 0 || it > 5) throw com.credilink.exception.BadRequestException("Required approvers must be between 0 and 5")
            portfolio.requiredApprovers = it
        }
        enforceMakerChecker?.let { portfolio.enforceMakerChecker = it }
        eligibleApproverRoles?.let {
            if (portfolio.requiredApprovers > 0 && it.isEmpty()) {
                throw com.credilink.exception.BadRequestException("Select at least one eligible role when required approvers > 0")
            }
            portfolio.eligibleApproverRoles = it
        }

        // Approver-pool sanity check — only when any of the three approval fields touched AND the
        // workflow is enabled. Prevents saving a config that locks loans in DRAFT (selected roles
        // have no members, or pool size < required count). Owners are counted in the pool because
        // their god-mode bypass lets them approve regardless of role.
        val approvalTouched = requiredApprovers != null || enforceMakerChecker != null || eligibleApproverRoles != null
        if (approvalTouched && portfolio.requiredApprovers > 0) {
            val pool = getApproverPool(portfolioId, tenantId)
            val poolSize = computePoolSize(pool, portfolio.eligibleApproverRoles)
            if (poolSize < portfolio.requiredApprovers) {
                throw com.credilink.exception.BadRequestException(
                    "Not enough eligible approvers — pool of $poolSize cannot satisfy the required ${portfolio.requiredApprovers}. " +
                    "Select more roles or invite members to the selected roles."
                )
            }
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

    /**
     * Computes the approver-pool snapshot for a portfolio: every role with the count of distinct
     * users that could approve a loan, plus a flag for the tenant Owner (always implicitly eligible
     * via god-mode bypass). Frontend uses this to show live pool size as the user toggles roles
     * and to block save when the pool can't satisfy `requiredApprovers`.
     *
     * "Active" = status not in (Pending, Suspended). Casing is permissive because historical data
     * has mixed conventions (Pending capitalized, ACTIVE/ACCEPTED uppercase).
     */
    @Transactional(readOnly = true)
    fun getApproverPool(portfolioId: UUID, tenantId: UUID): ApproverPool {
        val portfolio = getPortfolio(portfolioId, tenantId)
        val roles = portfolioRoleRepository.findByPortfolioId(portfolioId)
        val members = portfolioMemberRepository.findByPortfolioIdWithRole(portfolioId)

        val activeMembers = members.filter { it.status.lowercase() !in INACTIVE_MEMBER_STATUSES }

        val countsByRoleName = activeMembers
            .groupBy { it.portfolioRole?.name ?: "" }
            .mapValues { entry -> entry.value.distinctBy { it.userId }.size }

        val roleCounts = roles
            .mapNotNull { role ->
                val name = role.name?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
                ApproverPoolRole(name = name, memberCount = countsByRoleName[name] ?: 0)
            }
            .sortedBy { it.name }

        val ownerEligible = portfolio.tenantId?.let { tid ->
            tenantRepository.findById(tid).orElse(null)?.ownerUserId
        } != null

        return ApproverPool(roles = roleCounts, ownerEligible = ownerEligible)
    }

    /**
     * Computes the effective pool size for a given selection of roles. Used both by the frontend
     * preview endpoint and by save-time validation.
     */
    private fun computePoolSize(pool: ApproverPool, selectedRoles: List<String>): Int {
        val rolePool = pool.roles.filter { it.name in selectedRoles }.sumOf { it.memberCount }
        // Owner is implicitly eligible — counted as +1 since there is exactly one tenant Owner per
        // tenant and they cannot self-approve their own loans (maker-checker still applies).
        return rolePool + if (pool.ownerEligible) 1 else 0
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

/* ─── Approver Pool DTOs ─── */

data class ApproverPoolRole(val name: String, val memberCount: Int)

data class ApproverPool(
    val roles: List<ApproverPoolRole>,
    val ownerEligible: Boolean,
)
