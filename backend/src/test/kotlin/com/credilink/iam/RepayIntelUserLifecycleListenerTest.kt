package com.credilink.iam

import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.Optional
import java.util.UUID

class RepayIntelUserLifecycleListenerTest {

    private val userRepository = mockk<com.credilink.repository.UserRepository> {
        every { save(any<com.credilink.entity.User>()) } answers { firstArg() }
    }
    private lateinit var listener: RepayIntelUserLifecycleListener

    private val tenantId = UUID.randomUUID()
    private val userId = UUID.randomUUID()
    private val tenant = mockk<Tenant> { every { id } returns tenantId }

    @BeforeEach
    fun setup() {
        listener = RepayIntelUserLifecycleListener(userRepository)
    }

    @Test
    fun `onUserDeactivated marks RepayIntel user as suspended`() {
        val iamUser = mockk<User> { every { externalId } returns userId.toString(); every { email } returns "test@test.com" }
        val appUser = mockk<com.credilink.entity.User>(relaxed = true) {
            every { isActive } returns true
            every { status } returns "Active"
        }
        every { userRepository.findById(any<UUID>()) } returns Optional.of(appUser)

        listener.onUserDeactivated(iamUser, tenant)

        verify { appUser.isActive = false }
        verify { appUser.status = "Suspended" }
        verify { appUser.statusReason = "Deactivated via IAM" }
        verify { userRepository.save(appUser) }
    }

    @Test
    fun `onUserDeleted soft-deletes RepayIntel user`() {
        val iamUser = mockk<User> { every { externalId } returns userId.toString(); every { email } returns "test@test.com" }
        val appUser = mockk<com.credilink.entity.User>(relaxed = true) {
            every { isActive } returns true
            every { status } returns "Active"
        }
        every { userRepository.findById(any<UUID>()) } returns Optional.of(appUser)

        listener.onUserDeleted(iamUser, tenant)

        verify { appUser.isActive = false }
        verify { appUser.status = "Deleted" }
        verify { userRepository.save(appUser) }
    }

    @Test
    fun `skips when externalId is null`() {
        val iamUser = mockk<User> { every { externalId } returns null }

        listener.onUserDeactivated(iamUser, tenant)

        verify(exactly = 0) { userRepository.save(any()) }
    }

    @Test
    fun `skips when RepayIntel user not found`() {
        val iamUser = mockk<User> { every { externalId } returns userId.toString(); every { email } returns "gone@test.com" }
        every { userRepository.findById(userId) } returns Optional.empty()

        listener.onUserDeactivated(iamUser, tenant)

        verify(exactly = 0) { userRepository.save(any()) }
    }
}
