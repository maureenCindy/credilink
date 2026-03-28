package com.credilink.iam

import com.credilink.service.OtpService
import dev.mpofusindie.iam.exception.InvalidCredentialsException
import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import dev.mpofusindie.iam.service.SpiUserResolver
import dev.mpofusindie.iam.spi.AuthenticationRequest
import dev.mpofusindie.iam.spi.IamAuthenticationProvider
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Bridges RepayIntel's OTP verification with IAM's auth pipeline.
 *
 * Flow:
 * 1. Frontend calls POST /api/v1/auth/otp/request → sends OTP email
 * 2. User enters OTP code
 * 3. Frontend calls POST /api/iam/v1/auth/login with provider=otp, password=code
 * 4. IAM routes to this provider → verifies OTP against RepayIntel's User entity
 * 5. Returns IAM User (resolved via SpiUserResolver from RepayIntel's table)
 */
@Component
class OtpAuthenticationProvider(
    private val otpService: OtpService,
    private val appUserRepository: com.credilink.repository.UserRepository,
    private val spiUserResolver: SpiUserResolver
) : IamAuthenticationProvider {

    private val log = LoggerFactory.getLogger(javaClass)

    override val key: String = "otp"

    override fun supports(request: AuthenticationRequest): Boolean {
        return request.provider == "otp" && !request.password.isNullOrBlank()
    }

    override fun authenticate(request: AuthenticationRequest, tenant: Tenant): User {
        val code = request.password
            ?: throw InvalidCredentialsException()

        // Look up RepayIntel user — try tenant-scoped first, fall back to global email lookup
        val appUser = appUserRepository.findByEmailAndTenantId(request.email, tenant.id!!)
            ?: appUserRepository.findAllByEmail(request.email).firstOrNull()
            ?: throw InvalidCredentialsException()

        if (!appUser.isActive) {
            log.warn("OTP login attempt for deactivated user: {}", request.email)
            throw InvalidCredentialsException()
        }

        if (!otpService.verifyOtp(appUser, code)) {
            log.warn("Invalid OTP for user: {}", request.email)
            throw InvalidCredentialsException()
        }

        // OTP verified — clear it so it can't be reused
        otpService.clearOtp(appUser)

        // Resolve IAM user via SPI — ensure tenant shadow exists first
        val userTenantId = appUser.tenantId ?: tenant.id!!
        spiUserResolver.resolveTenantById(userTenantId)
        val iamUser = spiUserResolver.resolveUserByTenantAndEmail(userTenantId, appUser.email!!)
            ?: run {
                log.error("SPI user resolution failed for: {} in tenant: {}", appUser.email, userTenantId)
                throw InvalidCredentialsException()
            }

        log.info("OTP authentication successful for: {}", request.email)
        return iamUser
    }
}
