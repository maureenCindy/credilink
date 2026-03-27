package com.credilink.iam

import com.credilink.enums.Role
import com.credilink.enums.SubscriptionTier
import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import io.mockk.every
import io.mockk.mockk
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.Optional
import java.util.UUID

class RepayIntelClaimsEnricherTest {

    private val userRepository = mockk<com.credilink.repository.UserRepository>()
    private val tenantRepository = mockk<com.credilink.repository.TenantRepository>()

    private lateinit var enricher: RepayIntelClaimsEnricher

    private val tenantId = UUID.randomUUID()
    private val userId = UUID.randomUUID()
    private val iamTenant = mockk<Tenant> { every { id } returns tenantId }

    @BeforeEach
    fun setup() {
        enricher = RepayIntelClaimsEnricher(userRepository, tenantRepository)
    }

    @Test
    fun `enriches claims with user and tenant data`() {
        val iamUser = mockk<User> { every { externalId } returns userId.toString(); every { email } returns "test@test.com" }
        val appUser = mockk<com.credilink.entity.User> {
            every { id } returns userId
            every { role } returns Role.OWNER
            every { lenderId } returns null
        }
        val appTenant = mockk<com.credilink.entity.Tenant> {
            every { subscriptionTier } returns SubscriptionTier.PRO
            every { onboardingCompleted } returns true
        }

        every { userRepository.findById(userId) } returns Optional.of(appUser)
        every { tenantRepository.findById(tenantId) } returns Optional.of(appTenant)

        val claims = mutableMapOf<String, Any>()
        enricher.enrich(claims, iamUser, iamTenant)

        assertThat(claims["crediUserId"]).isEqualTo(userId.toString())
        assertThat(claims["crediRole"]).isEqualTo("OWNER")
        assertThat(claims["subscriptionTier"]).isEqualTo("PRO")
        assertThat(claims["onboardingCompleted"]).isEqualTo(true)
        assertThat(claims).doesNotContainKey("lenderId")
    }

    @Test
    fun `includes lenderId for LENDER role`() {
        val lenderId = UUID.randomUUID()
        val iamUser = mockk<User> { every { externalId } returns userId.toString(); every { email } returns "lender@test.com" }
        val appUser = mockk<com.credilink.entity.User> {
            every { id } returns userId
            every { role } returns Role.LENDER
            every { this@mockk.lenderId } returns lenderId
        }

        every { userRepository.findById(userId) } returns Optional.of(appUser)
        every { tenantRepository.findById(tenantId) } returns Optional.of(mockk {
            every { subscriptionTier } returns SubscriptionTier.STARTER
            every { onboardingCompleted } returns false
        })

        val claims = mutableMapOf<String, Any>()
        enricher.enrich(claims, iamUser, iamTenant)

        assertThat(claims["crediRole"]).isEqualTo("LENDER")
        assertThat(claims["lenderId"]).isEqualTo(lenderId.toString())
    }

    @Test
    fun `skips enrichment when externalId is null`() {
        val iamUser = mockk<User> { every { externalId } returns null }

        val claims = mutableMapOf<String, Any>()
        enricher.enrich(claims, iamUser, iamTenant)

        assertThat(claims).isEmpty()
    }

    @Test
    fun `handles missing RepayIntel user gracefully`() {
        val iamUser = mockk<User> { every { externalId } returns userId.toString(); every { email } returns "gone@test.com" }
        every { userRepository.findById(userId) } returns Optional.empty()

        val claims = mutableMapOf<String, Any>()
        enricher.enrich(claims, iamUser, iamTenant)

        assertThat(claims).isEmpty()
    }
}
