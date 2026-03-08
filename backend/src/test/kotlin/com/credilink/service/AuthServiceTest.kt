package com.credilink.service

import com.credilink.dto.request.LoginRequest
import com.credilink.entity.Tenant
import com.credilink.entity.User
import com.credilink.enums.AuditAction
import com.credilink.enums.Role
import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import com.credilink.exception.UnauthorizedException
import com.credilink.repository.TenantRepository
import com.credilink.repository.UserRepository
import com.credilink.security.JwtTokenProvider
import io.mockk.*
import io.mockk.impl.annotations.InjectMockKs
import io.mockk.impl.annotations.MockK
import io.mockk.junit5.MockKExtension
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.util.*

@ExtendWith(MockKExtension::class)
class AuthServiceTest {

    @MockK
    lateinit var userRepository: UserRepository

    @MockK
    lateinit var tenantRepository: TenantRepository

    @MockK
    lateinit var passwordEncoder: org.springframework.security.crypto.password.PasswordEncoder

    @MockK
    lateinit var jwtTokenProvider: JwtTokenProvider

    @MockK
    lateinit var auditService: AuditService

    @InjectMockKs
    lateinit var authService: AuthService

    private fun createTestUser(tenantId: UUID, userId: UUID = UUID.randomUUID()): User {
        return User().apply {
            id = userId
            this.tenantId = tenantId
            email = "test@example.com"
            passwordHash = "encoded-password"
            firstName = "John"
            lastName = "Doe"
            role = Role.OWNER
            isActive = true
        }
    }

    private fun createTestTenant(tenantId: UUID = UUID.randomUUID()): Tenant {
        return Tenant().apply {
            id = tenantId
            name = "Test Org"
            slug = "test-org"
            subscriptionTier = SubscriptionTier.STARTER
            status = TenantStatus.ACTIVE
        }
    }

    @Test
    fun `login with valid credentials returns AuthResponse with tokens`() {
        val tenantId = UUID.randomUUID()
        val userId = UUID.randomUUID()
        val user = createTestUser(tenantId, userId)
        val tenant = createTestTenant(tenantId)
        val request = LoginRequest(email = "test@example.com", password = "password123")

        every { userRepository.findByEmail("test@example.com") } returns user
        every { passwordEncoder.matches("password123", "encoded-password") } returns true
        every { tenantRepository.findById(tenantId) } returns Optional.of(tenant)
        every { userRepository.save(any()) } returns user
        every { jwtTokenProvider.generateAccessToken(userId, tenantId, "test@example.com", "OWNER") } returns "access-token"
        every { jwtTokenProvider.generateRefreshToken(userId, tenantId) } returns "refresh-token"
        every { jwtTokenProvider.getExpiryMs() } returns 3600000L
        every { auditService.log(any(), any(), any(), any(), any(), any()) } just runs

        val result = authService.login(request)

        assertEquals("access-token", result.accessToken)
        assertEquals("refresh-token", result.refreshToken)
        assertEquals(3600000L, result.expiresIn)
        assertEquals("test@example.com", result.user.email)
        assertEquals("Test Org", result.tenant.name)

        verify { userRepository.save(match { it.lastLoginAt != null }) }
        verify { auditService.log(tenantId, userId, AuditAction.LOGIN, "User", userId, any()) }
    }

    @Test
    fun `login with wrong password throws UnauthorizedException`() {
        val tenantId = UUID.randomUUID()
        val user = createTestUser(tenantId)
        val request = LoginRequest(email = "test@example.com", password = "wrong-password")

        every { userRepository.findByEmail("test@example.com") } returns user
        every { passwordEncoder.matches("wrong-password", "encoded-password") } returns false

        val exception = assertThrows(UnauthorizedException::class.java) {
            authService.login(request)
        }
        assertEquals("Invalid email or password", exception.message)
    }

    @Test
    fun `login with non-existent email throws UnauthorizedException`() {
        val request = LoginRequest(email = "unknown@example.com", password = "password123")

        every { userRepository.findByEmail("unknown@example.com") } returns null

        val exception = assertThrows(UnauthorizedException::class.java) {
            authService.login(request)
        }
        assertEquals("Invalid email or password", exception.message)
    }

    @Test
    fun `login with disabled account throws UnauthorizedException`() {
        val tenantId = UUID.randomUUID()
        val user = createTestUser(tenantId).apply { isActive = false }
        val request = LoginRequest(email = "test@example.com", password = "password123")

        every { userRepository.findByEmail("test@example.com") } returns user

        val exception = assertThrows(UnauthorizedException::class.java) {
            authService.login(request)
        }
        assertEquals("Account is disabled", exception.message)
    }

    @Test
    fun `refresh with valid token returns new AuthResponse`() {
        val tenantId = UUID.randomUUID()
        val userId = UUID.randomUUID()
        val user = createTestUser(tenantId, userId)
        val tenant = createTestTenant(tenantId)

        every { jwtTokenProvider.validateToken("valid-refresh-token") } returns true
        every { jwtTokenProvider.getUserIdFromToken("valid-refresh-token") } returns userId
        every { userRepository.findById(userId) } returns Optional.of(user)
        every { tenantRepository.findById(tenantId) } returns Optional.of(tenant)
        every { jwtTokenProvider.generateAccessToken(userId, tenantId, "test@example.com", "OWNER") } returns "new-access-token"
        every { jwtTokenProvider.generateRefreshToken(userId, tenantId) } returns "new-refresh-token"
        every { jwtTokenProvider.getExpiryMs() } returns 3600000L

        val result = authService.refresh("valid-refresh-token")

        assertEquals("new-access-token", result.accessToken)
        assertEquals("new-refresh-token", result.refreshToken)
        assertEquals(3600000L, result.expiresIn)
    }

    @Test
    fun `refresh with invalid token throws UnauthorizedException`() {
        every { jwtTokenProvider.validateToken("invalid-token") } returns false

        val exception = assertThrows(UnauthorizedException::class.java) {
            authService.refresh("invalid-token")
        }
        assertEquals("Invalid or expired refresh token", exception.message)
    }
}
