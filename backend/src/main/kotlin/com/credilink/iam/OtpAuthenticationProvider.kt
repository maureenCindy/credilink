package com.credilink.iam

import com.credilink.service.OtpService
import dev.mpofusindie.iam.exception.InvalidCredentialsException
import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import dev.mpofusindie.iam.repository.UserRepository
import dev.mpofusindie.iam.spi.AuthenticationRequest
import dev.mpofusindie.iam.spi.IamAuthenticationProvider
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Bridges RepayIntel's existing OTP verification with IAM's auth pipeline.
 *
 * Flow:
 * 1. Frontend calls POST /api/v1/auth/otp/request (RepayIntel endpoint) → sends OTP email
 * 2. User enters OTP code
 * 3. Frontend calls POST /api/iam/v1/auth/login with provider=otp, credentials={code: "123456"}
 * 4. IAM routes to this provider → we verify the OTP against RepayIntel's User entity
 * 5. Return the IAM User (looked up by email + tenant)
 *
 * The OTP code is stored as a BCrypt hash on RepayIntel's `users.otp_code` column
 * with `users.otp_expires_at` for expiry. RepayIntel's OtpService handles both
 * generation (in the request endpoint) and verification (here).
 */
@Component
class OtpAuthenticationProvider(
    private val otpService: OtpService,
    private val appUserRepository: com.credilink.repository.UserRepository,
    private val iamUserRepository: UserRepository
) : IamAuthenticationProvider {

    private val log = LoggerFactory.getLogger(javaClass)

    override val key: String = "otp"

    override fun supports(request: AuthenticationRequest): Boolean {
        return request.provider == "otp" && !request.password.isNullOrBlank()
    }

    override fun authenticate(request: AuthenticationRequest, tenant: Tenant): User {
        // OTP code comes via the password field in LoginRequest
        val code = request.password
            ?: throw InvalidCredentialsException()

        // Look up RepayIntel user to verify OTP against stored hash
        val appUser = appUserRepository.findByEmailAndTenantId(request.email, tenant.id!!)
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

        // Return the corresponding IAM user
        val iamUser = iamUserRepository.findByTenantIdAndEmail(tenant.id!!, request.email)
            ?: run {
                log.error("IAM user not found for verified OTP user: {} in tenant: {}", request.email, tenant.id)
                throw InvalidCredentialsException()
            }

        log.info("OTP authentication successful for: {}", request.email)
        return iamUser
    }
}
