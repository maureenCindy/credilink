package com.credilink.service

import com.credilink.dto.request.ForgotPasswordRequest
import com.credilink.dto.request.LoginRequest
import com.credilink.dto.request.ResetPasswordRequest
import com.credilink.dto.response.AuthResponse
import com.credilink.exception.BadRequestException
import com.credilink.exception.TwoFactorRequiredException
import com.credilink.exception.UnauthorizedException
import com.credilink.mapper.toResponse
import com.credilink.mapper.toSummary
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.security.JwtTokenProvider
import com.credilink.enums.AuditAction
import org.slf4j.LoggerFactory
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class AuthService(
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository,
    private val passwordEncoder: PasswordEncoder,
    private val jwtTokenProvider: JwtTokenProvider,
    private val auditService: AuditService,
    private val emailService: EmailService,
    private val totpService: TotpService,
    @Value("\${app.frontend-url:http://localhost:5173}") private val frontendUrl: String
) {
    private val log = LoggerFactory.getLogger(javaClass)
    @Transactional
    fun login(request: LoginRequest): AuthResponse {
        val user = userRepository.findByEmail(request.email)
            ?: throw UnauthorizedException("Invalid email or password")

        if (!user.isActive) {
            throw UnauthorizedException("Account is disabled")
        }

        if (!passwordEncoder.matches(request.password, user.passwordHash)) {
            throw UnauthorizedException("Invalid email or password")
        }

        // Two-factor authentication check
        if (user.is2faEnabled && user.totpSecret != null) {
            if (request.totpCode.isNullOrBlank()) {
                throw TwoFactorRequiredException()
            }
            if (!totpService.verifyCode(user.totpSecret!!, request.totpCode)) {
                throw UnauthorizedException("Invalid two-factor authentication code")
            }
        }

        val tenant = tenantRepository.findById(user.tenantId!!)
            .orElseThrow { UnauthorizedException("Tenant not found") }

        // Update last login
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

    @Transactional
    fun forgotPassword(request: ForgotPasswordRequest) {
        val user = userRepository.findByEmail(request.email)
        if (user == null || !user.isActive) {
            // Always return success to prevent email enumeration
            log.info("Password reset requested for unknown/inactive email: {}", request.email)
            return
        }

        val token = UUID.randomUUID().toString()
        user.passwordResetToken = token
        user.passwordResetTokenExpiresAt = Instant.now().plusSeconds(3600) // 1 hour
        userRepository.save(user)

        val resetLink = "$frontendUrl/reset-password?token=$token"
        try {
            emailService.sendPasswordResetEmail(
                to = user.email!!,
                userName = "${user.firstName} ${user.lastName}",
                resetLink = resetLink
            )
            log.info("Password reset email sent to {}", user.email)
        } catch (e: Exception) {
            log.error("Failed to send password reset email to {}: {}", user.email, e.message)
        }
    }

    @Transactional
    fun resetPassword(request: ResetPasswordRequest) {
        val user = userRepository.findByPasswordResetToken(request.token)
            ?: throw BadRequestException("Invalid or expired reset token")

        if (user.passwordResetTokenExpiresAt == null || user.passwordResetTokenExpiresAt!!.isBefore(Instant.now())) {
            throw BadRequestException("Reset token has expired")
        }

        user.passwordHash = passwordEncoder.encode(request.newPassword)
        user.passwordResetToken = null
        user.passwordResetTokenExpiresAt = null
        userRepository.save(user)

        auditService.log(
            tenantId = user.tenantId!!,
            userId = user.id!!,
            action = AuditAction.UPDATE,
            entityType = "User",
            entityId = user.id,
            description = "Password reset via email for: ${user.email}"
        )

        log.info("Password reset successful for {}", user.email)
    }
}
