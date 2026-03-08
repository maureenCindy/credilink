package com.credilink.service

import com.credilink.dto.request.SignupRequest
import com.credilink.entity.SubscriptionPlan
import com.credilink.entity.Tenant
import com.credilink.entity.User
import com.credilink.enums.Role
import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import com.credilink.exception.DuplicateResourceException
import com.credilink.repository.*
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
class TenantServiceTest {

    @MockK
    lateinit var tenantRepository: TenantRepository

    @MockK
    lateinit var userRepository: UserRepository

    @MockK
    lateinit var subscriptionPlanRepository: SubscriptionPlanRepository

    @MockK
    lateinit var investorRepository: InvestorRepository

    @MockK
    lateinit var loanRepository: LoanRepository

    @MockK
    lateinit var passwordEncoder: org.springframework.security.crypto.password.PasswordEncoder

    @MockK
    lateinit var jwtTokenProvider: JwtTokenProvider

    @MockK
    lateinit var auditService: AuditService

    @InjectMockKs
    lateinit var tenantService: TenantService

    @Test
    fun `signup creates tenant with slug and OWNER user and returns AuthResponse`() {
        val request = SignupRequest(
            orgName = "Acme Corp",
            email = "owner@acme.com",
            password = "password123",
            firstName = "Jane",
            lastName = "Smith"
        )

        val tenantId = UUID.randomUUID()
        val userId = UUID.randomUUID()

        every { tenantRepository.existsBySlug(any()) } returns false
        every { tenantRepository.save(any<Tenant>()) } answers {
            firstArg<Tenant>().apply {
                id = tenantId
            }
        }
        every { userRepository.findByEmail("owner@acme.com") } returns null
        every { passwordEncoder.encode("password123") } returns "encoded-pass"
        every { userRepository.save(any<User>()) } answers {
            firstArg<User>().apply {
                id = userId
            }
        }
        every { auditService.log(any(), any(), any(), any(), any(), any()) } just runs
        every { jwtTokenProvider.generateAccessToken(userId, tenantId, "owner@acme.com", "OWNER") } returns "access-token"
        every { jwtTokenProvider.generateRefreshToken(userId, tenantId) } returns "refresh-token"
        every { jwtTokenProvider.getExpiryMs() } returns 3600000L

        val result = tenantService.signup(request)

        assertEquals("access-token", result.accessToken)
        assertEquals("refresh-token", result.refreshToken)

        verify {
            tenantRepository.save(match<Tenant> { tenant ->
                tenant.name == "Acme Corp" &&
                    tenant.subscriptionTier == SubscriptionTier.STARTER &&
                    tenant.status == TenantStatus.ACTIVE
            })
        }

        verify {
            userRepository.save(match<User> { user ->
                user.email == "owner@acme.com" &&
                    user.role == Role.OWNER &&
                    user.passwordHash == "encoded-pass"
            })
        }

        // Verify the tenant slug is not empty
        verify {
            tenantRepository.save(match<Tenant> { tenant ->
                !tenant.slug.isNullOrBlank()
            })
        }
    }

    @Test
    fun `signup with duplicate email throws DuplicateResourceException`() {
        val request = SignupRequest(
            orgName = "Acme Corp",
            email = "existing@acme.com",
            password = "password123",
            firstName = "Jane",
            lastName = "Smith"
        )

        every { tenantRepository.existsBySlug(any()) } returns false
        every { tenantRepository.save(any<Tenant>()) } answers {
            firstArg<Tenant>().apply { id = UUID.randomUUID() }
        }
        every { passwordEncoder.encode("password123") } returns "encoded-pass"
        every { userRepository.findByEmail("existing@acme.com") } returns User().apply {
            id = UUID.randomUUID()
            email = "existing@acme.com"
        }

        assertThrows(DuplicateResourceException::class.java) {
            tenantService.signup(request)
        }
    }

    @Test
    fun `getUsage returns correct counts from repositories`() {
        val tenantId = UUID.randomUUID()
        val tenant = Tenant().apply {
            id = tenantId
            name = "Test Org"
            slug = "test-org"
            subscriptionTier = SubscriptionTier.STARTER
            status = TenantStatus.ACTIVE
        }
        val plan = SubscriptionPlan().apply {
            tier = SubscriptionTier.STARTER
            maxInvestors = 50
            maxLoans = 100
            maxUsers = 5
        }

        every { tenantRepository.findById(tenantId) } returns Optional.of(tenant)
        every { subscriptionPlanRepository.findByTier(SubscriptionTier.STARTER) } returns plan
        every { investorRepository.countByTenantId(tenantId) } returns 10L
        every { loanRepository.countByTenantId(tenantId) } returns 25L
        every { userRepository.countByTenantId(tenantId) } returns 3L

        val result = tenantService.getUsage(tenantId)

        assertEquals("STARTER", result.tier)
        assertEquals(10L, result.currentInvestors)
        assertEquals(50, result.maxInvestors)
        assertEquals(25L, result.currentLoans)
        assertEquals(100, result.maxLoans)
        assertEquals(3L, result.currentUsers)
        assertEquals(5, result.maxUsers)
    }
}
