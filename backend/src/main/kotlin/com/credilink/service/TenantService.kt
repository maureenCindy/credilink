package com.credilink.service

import com.credilink.dto.request.SignupRequest
import com.credilink.dto.request.UpdateTenantRequest
import com.credilink.dto.response.PlanUsageResponse
import com.credilink.dto.response.TenantResponse
import com.credilink.entity.Tenant
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.enums.LoanStatus
import com.credilink.enums.Role
import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import com.credilink.exception.DuplicateResourceException
import com.credilink.mapper.toResponse
import com.credilink.mapper.toSummary
import com.credilink.repository.LenderRepository
import com.credilink.repository.LoanRepository
import com.credilink.repository.SubscriptionPlanRepository
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.util.SlugGenerator
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID
import com.credilink.dto.response.AuthResponse

@Service
class TenantService(
    private val tenantRepository: TenantRepository,
    private val userRepository: UserRepository,
    private val subscriptionPlanRepository: SubscriptionPlanRepository,
    private val lenderRepository: LenderRepository,
    private val loanRepository: LoanRepository,
    private val auditService: AuditService,
    private val otpService: OtpService,
    private val portfolioService: PortfolioService,
    private val sampleDataService: SampleDataService,
    private val portfolioMemberRepository: com.credilink.repository.PortfolioMemberRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun signup(request: SignupRequest): AuthResponse {
        val slug = generateUniqueSlug(request.orgName)

        // Check if email already exists globally
        if (userRepository.findByEmail(request.email) != null) {
            throw DuplicateResourceException("An account with this email already exists")
        }

        // Create tenant
        val tenant = Tenant().apply {
            name = request.orgName
            this.slug = slug
            subscriptionTier = SubscriptionTier.STARTER
            status = TenantStatus.ACTIVE
        }
        val savedTenant = tenantRepository.save(tenant)

        // Create owner user (no password — passwordless)
        val user = User().apply {
            tenantId = savedTenant.id
            email = request.email
            firstName = request.firstName
            lastName = request.lastName
        }

        val savedUser = userRepository.save(user)

        // Link owner to tenant
        savedTenant.ownerUserId = savedUser.id
        tenantRepository.save(savedTenant)

        auditService.log(
            tenantId = savedTenant.id!!,
            userId = savedUser.id!!,
            action = AuditAction.CREATE,
            entityType = "Tenant",
            entityId = savedTenant.id,
            description = "Created tenant: ${savedTenant.name} (${savedTenant.slug})"
        )

        // Set external_id so IAM's claims enricher can find this user
        savedUser.externalId = savedUser.id.toString()
        savedUser.authProvider = "otp"
        userRepository.save(savedUser)

        // Check if user was already invited to portfolios (via email before signup)
        val existingMemberships = portfolioMemberRepository.findByUserId(savedUser.id!!)
        if (existingMemberships.isEmpty()) {
            // New user with no invitations — create sample portfolio with seed data
            val ownerName = "${request.firstName} ${request.lastName}".trim()
            val portfolio = portfolioService.createDefaultPortfolio(savedTenant.id!!, savedUser.id!!, ownerName)
            sampleDataService.populate(portfolio)
        } else {
            log.info("User {} has {} existing portfolio memberships — skipping sample portfolio", savedUser.email, existingMemberships.size)
        }

        // Send OTP so user can login immediately after signup
        otpService.sendOtp(savedUser)

        return AuthResponse(
            accessToken = "",  // No token — user must complete OTP login
            refreshToken = "",
            expiresIn = 0,
            user = savedUser.toResponse(),
            tenant = savedTenant.toSummary()
        )
    }

    @Transactional(readOnly = true)
    fun getTenant(tenantId: UUID): TenantResponse {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        return tenant.toResponse()
    }

    @Transactional(readOnly = true)
    fun getUsage(tenantId: UUID): PlanUsageResponse {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()
        val tier = tenant.subscriptionTier
        val plan = subscriptionPlanRepository.findByTier(tier)
            ?: throw IllegalStateException("No plan found")

        val activeStatuses = listOf(LoanStatus.ACTIVE, LoanStatus.MATURED, LoanStatus.DEFAULTED, LoanStatus.RESTRUCTURED)

        return PlanUsageResponse(
            tier = tier.name,
            currentLenders = lenderRepository.countByTenantId(tenantId),
            maxLenders = plan.maxLenders ?: throw IllegalStateException("Plan maxLenders must not be null"),
            currentLoans = loanRepository.countByTenantId(tenantId),
            maxLoans = plan.maxLoans ?: throw IllegalStateException("Plan maxLoans must not be null"),
            activeLoans = loanRepository.countByTenantIdAndStatusIn(tenantId, activeStatuses),
            currentUsers = userRepository.countByTenantId(tenantId) - 1, // Exclude owner
            maxUsers = plan.maxUsers ?: throw IllegalStateException("Plan maxUsers must not be null")
        )
    }

    @Transactional
    fun updateTenant(tenantId: UUID, userId: UUID, request: UpdateTenantRequest): TenantResponse {
        val tenant = tenantRepository.findById(tenantId).orElseThrow()

        request.name?.let { tenant.name = it.trim() }
        request.slug?.let { tenant.slug = it.trim() }
        request.country?.let { tenant.country = it.trim() }
        request.timezone?.let { tenant.timezone = it.trim() }
        request.preferredCurrency?.let { tenant.preferredCurrency = it.trim() }
        request.notificationChannel?.let { tenant.notificationChannel = it.trim() }
        request.dateFormat?.let { tenant.dateFormat = it.trim() }
        request.numberFormat?.let { tenant.numberFormat = it.trim() }
        request.fiscalYearStartMonth?.let { tenant.fiscalYearStartMonth = it.coerceIn(1, 12) }
        request.tagline?.let { tenant.tagline = it.trim().ifBlank { null } }
        request.brandColor?.let { tenant.brandColor = it.trim() }
        request.logoUrl?.let { tenant.logoUrl = it.trim().ifBlank { null } }

        // Account-level defaults
        request.taskReminderDaysBefore?.let { tenant.taskReminderDaysBefore = it.coerceIn(1, 30) }
        request.defaultVerdictGreenMaxRate?.let { tenant.defaultVerdictGreenMaxRate = it }
        request.defaultVerdictGreenMaxTenor?.let { tenant.defaultVerdictGreenMaxTenor = it.coerceIn(1, 120) }
        request.defaultVerdictAmberMaxRate?.let { tenant.defaultVerdictAmberMaxRate = it }
        request.defaultVerdictAmberMaxTenor?.let { tenant.defaultVerdictAmberMaxTenor = it.coerceIn(1, 120) }
        request.defaultQuietHoursStart?.let { tenant.defaultQuietHoursStart = it.trim() }
        request.defaultQuietHoursEnd?.let { tenant.defaultQuietHoursEnd = it.trim() }
        request.defaultMaxRemindersPerLoan?.let { tenant.defaultMaxRemindersPerLoan = it.coerceIn(1, 20) }

        val saved = tenantRepository.save(tenant)

        auditService.log(
            tenantId = tenantId,
            userId = userId,
            action = AuditAction.UPDATE,
            entityType = "Tenant",
            entityId = tenantId,
            description = "Updated tenant settings"
        )

        return saved.toResponse()
    }

    private fun generateUniqueSlug(name: String): String {
        var slug = SlugGenerator.generate(name)
        var counter = 1
        while (tenantRepository.existsBySlug(slug)) {
            slug = "${SlugGenerator.generate(name)}-$counter"
            counter++
        }
        return slug
    }
}
