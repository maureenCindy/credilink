package com.credilink.service

import com.credilink.dto.response.AuthResponse
import com.credilink.dto.response.TenantAccountResponse
import com.credilink.entity.Tenant
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.enums.Role
import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import com.credilink.exception.BadRequestException
import com.credilink.exception.UnauthorizedException
import com.credilink.mapper.toResponse
import com.credilink.mapper.toSummary
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.security.JwtTokenProvider
import com.credilink.util.SlugGenerator
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

data class OtpResult(
    val devOtp: String? = null,
    val requiresTenantSelection: Boolean = false,
    val tenants: List<TenantAccountResponse>? = null
)

@Service("appAuthService")
class AuthService(
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository,
    private val jwtTokenProvider: JwtTokenProvider,
    private val auditService: AuditService,
    private val otpService: OtpService,
    private val googleAuthService: GoogleAuthService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional
    fun requestOtp(email: String): OtpResult? {
        val users = userRepository.findAllByEmail(email).filter { it.isActive }
        if (users.isEmpty()) {
            log.info("OTP requested for unknown/inactive email: {}", email)
            return null
        }

        // Send OTP to the first user (OTP is per-email, stored on one user record)
        val devOtp = otpService.sendOtp(users.first())

        if (users.size > 1) {
            val tenants = users.map { user ->
                val tenant = tenantRepository.findById(user.tenantId!!).orElse(null)
                TenantAccountResponse(
                    userId = user.id.toString(),
                    tenantId = user.tenantId.toString(),
                    tenantName = tenant?.name ?: "Unknown",
                    role = user.role?.name ?: "STAFF"
                )
            }
            return OtpResult(
                devOtp = devOtp,
                requiresTenantSelection = true,
                tenants = tenants
            )
        }

        return OtpResult(devOtp = devOtp)
    }

    @Transactional
    fun verifyOtp(email: String, code: String, tenantId: UUID?): AuthResponse {
        val users = userRepository.findAllByEmail(email).filter { it.isActive }
        if (users.isEmpty()) throw UnauthorizedException("Invalid email or OTP")

        // OTP was stored on the first user (same order as request)
        val otpUser = users.first()
        if (!otpService.verifyOtp(otpUser, code)) {
            throw UnauthorizedException("Invalid or expired OTP")
        }
        otpService.clearOtp(otpUser)

        // Determine which user/tenant to log into
        val targetUser = if (tenantId != null && users.size > 1) {
            users.find { it.tenantId == tenantId }
                ?: throw UnauthorizedException("No account found in selected tenant")
        } else {
            users.first()
        }

        return generateAuthResponse(targetUser)
    }

    @Transactional
    fun googleAuth(idToken: String): AuthResponse {
        val googleUser = googleAuthService.verifyIdToken(idToken)

        if (!googleUser.emailVerified) {
            throw UnauthorizedException("Google email not verified")
        }

        // Try to find existing user by Google ID first, then by email
        var user = googleUser.sub.let { googleId ->
            userRepository.findByGoogleId(googleId)
        } ?: userRepository.findAllByEmail(googleUser.email).firstOrNull()

        if (user != null) {
            // Link Google ID if not already linked
            if (user.googleId == null) {
                user.googleId = googleUser.sub
                userRepository.save(user)
            }

            if (!user.isActive) {
                throw UnauthorizedException("Account is disabled")
            }

            return generateAuthResponse(user)
        }

        // New user — create tenant + owner (auto-signup via Google)
        val slug = generateUniqueSlug(googleUser.givenName ?: googleUser.email.substringBefore("@"))

        val tenant = Tenant().apply {
            name = "${googleUser.givenName ?: googleUser.email.substringBefore("@")}'s Workspace"
            this.slug = slug
            subscriptionTier = SubscriptionTier.STARTER
            status = TenantStatus.ACTIVE
        }
        val savedTenant = tenantRepository.save(tenant)

        user = User().apply {
            tenantId = savedTenant.id
            email = googleUser.email
            firstName = googleUser.givenName ?: googleUser.email.substringBefore("@")
            lastName = googleUser.familyName ?: ""
            role = Role.OWNER
            googleId = googleUser.sub
            isActive = true
        }
        val savedUser = userRepository.save(user)

        savedTenant.ownerUserId = savedUser.id
        tenantRepository.save(savedTenant)

        auditService.log(
            tenantId = savedTenant.id!!,
            userId = savedUser.id!!,
            action = AuditAction.CREATE,
            entityType = "Tenant",
            entityId = savedTenant.id,
            description = "Created tenant via Google OAuth: ${savedTenant.name}"
        )

        return generateAuthResponse(savedUser)
    }

    fun refresh(refreshToken: String): AuthResponse {
        if (!jwtTokenProvider.validateToken(refreshToken)) {
            throw UnauthorizedException("Invalid or expired refresh token")
        }

        val userId = jwtTokenProvider.getUserIdFromToken(refreshToken)
        val user = userRepository.findById(userId)
            .orElseThrow { UnauthorizedException("User not found") }

        if (!user.isActive) {
            throw UnauthorizedException("Account is disabled")
        }

        val tenant = tenantRepository.findById(user.tenantId!!)
            .orElseThrow { UnauthorizedException("Tenant not found") }

        val newAccessToken = jwtTokenProvider.generateAccessToken(
            user.id!!, user.tenantId!!, user.email!!, user.role!!.name
        )
        val newRefreshToken = jwtTokenProvider.generateRefreshToken(user.id!!, user.tenantId!!)

        return AuthResponse(
            accessToken = newAccessToken,
            refreshToken = newRefreshToken,
            expiresIn = jwtTokenProvider.getExpiryMs(),
            user = user.toResponse(),
            tenant = tenant.toSummary()
        )
    }

    private fun generateAuthResponse(user: User): AuthResponse {
        val tenant = tenantRepository.findById(user.tenantId!!)
            .orElseThrow { UnauthorizedException("Tenant not found") }

        user.lastLoginAt = Instant.now()
        userRepository.save(user)

        val accessToken = jwtTokenProvider.generateAccessToken(
            user.id!!, user.tenantId!!, user.email!!, user.role!!.name
        )
        val refreshToken = jwtTokenProvider.generateRefreshToken(user.id!!, user.tenantId!!)

        auditService.log(
            tenantId = user.tenantId!!,
            userId = user.id!!,
            action = AuditAction.LOGIN,
            entityType = "User",
            entityId = user.id,
            description = "User logged in: ${user.email}"
        )

        return AuthResponse(
            accessToken = accessToken,
            refreshToken = refreshToken,
            expiresIn = jwtTokenProvider.getExpiryMs(),
            user = user.toResponse(),
            tenant = tenant.toSummary()
        )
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
