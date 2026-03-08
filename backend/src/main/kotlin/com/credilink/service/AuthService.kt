package com.credilink.service

import com.credilink.dto.request.LoginRequest
import com.credilink.dto.response.AuthResponse
import com.credilink.exception.BadRequestException
import com.credilink.exception.UnauthorizedException
import com.credilink.mapper.toResponse
import com.credilink.mapper.toSummary
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.security.JwtTokenProvider
import com.credilink.enums.AuditAction
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant

@Service
class AuthService(
    private val userRepository: UserRepository,
    private val tenantRepository: TenantRepository,
    private val passwordEncoder: PasswordEncoder,
    private val jwtTokenProvider: JwtTokenProvider,
    private val auditService: AuditService
) {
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
}
