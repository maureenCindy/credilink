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
import jakarta.persistence.EntityManager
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
    private val entityManager: EntityManager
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
            role = Role.OWNER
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

        // Sync tenant + user to IAM's tables (iam_tenants, iam_users)
        // IAM uses separate tables, so we must insert there for IAM auth to work.
        entityManager.createNativeQuery("""
            INSERT INTO iam_tenants (id, name, slug, is_active, version, created_at, updated_at)
            VALUES (:id, :name, :slug, true, 0, now(), now())
            ON CONFLICT (id) DO NOTHING
        """.trimIndent())
            .setParameter("id", savedTenant.id)
            .setParameter("name", savedTenant.name)
            .setParameter("slug", savedTenant.slug)
            .executeUpdate()

        entityManager.createNativeQuery("""
            INSERT INTO iam_users (id, tenant_id, email, first_name, last_name, is_active, auth_provider, external_id, version, created_at, updated_at)
            VALUES (:id, :tenantId, :email, :firstName, :lastName, true, 'otp', :externalId, 0, now(), now())
            ON CONFLICT (tenant_id, email) DO NOTHING
        """.trimIndent())
            .setParameter("id", savedUser.id)
            .setParameter("tenantId", savedTenant.id)
            .setParameter("email", request.email)
            .setParameter("firstName", request.firstName)
            .setParameter("lastName", request.lastName)
            .setParameter("externalId", savedUser.id.toString())
            .executeUpdate()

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
            currentUsers = userRepository.countByTenantIdAndRoleNot(tenantId, com.credilink.enums.Role.OWNER),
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
        request.agreementMode?.let { tenant.agreementMode = it.trim() }
        request.allowExternalUpload?.let { tenant.allowExternalUpload = it }
        request.brandColor?.let { tenant.brandColor = it.trim() }
        request.logoUrl?.let { tenant.logoUrl = it.trim().ifBlank { null } }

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
