package com.credilink.iam

import com.credilink.enums.Role
import dev.mpofusindie.iam.dto.RoleResponse
import dev.mpofusindie.iam.model.Tenant
import dev.mpofusindie.iam.model.User
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

class IamDataMigratorTest {

    private val appTenantRepository = mockk<com.credilink.repository.TenantRepository>()
    private val appUserRepository = mockk<com.credilink.repository.UserRepository>()
    private val iamRoleRepository = mockk<dev.mpofusindie.iam.repository.RoleRepository>()
    private val iamRoleService = mockk<dev.mpofusindie.iam.service.RoleService>()
    private val iamUserService = mockk<dev.mpofusindie.iam.service.UserService>(relaxed = true)
    private val iamUserRepository = mockk<dev.mpofusindie.iam.repository.UserRepository>()

    private lateinit var migrator: IamDataMigrator

    private val tenantId = UUID.randomUUID()
    private val ownerRoleId = UUID.randomUUID()
    private val staffRoleId = UUID.randomUUID()
    private val lenderRoleId = UUID.randomUUID()

    @BeforeEach
    fun setup() {
        migrator = IamDataMigrator(
            appTenantRepository, appUserRepository,
            iamRoleRepository, iamRoleService, iamUserService, iamUserRepository
        )
    }

    @Test
    fun `creates roles and assigns users for each tenant`() {
        val tenant = mockk<com.credilink.entity.Tenant> { every { id } returns tenantId }
        every { appTenantRepository.findAll() } returns listOf(tenant)

        // No existing roles
        every { iamRoleRepository.findByTenantIdAndName(tenantId, any()) } returns null

        // Role creation returns responses
        every { iamRoleService.create(tenantId, match { it.name == "OWNER" }) } returns
            mockk { every { id } returns ownerRoleId }
        every { iamRoleService.create(tenantId, match { it.name == "STAFF" }) } returns
            mockk { every { id } returns staffRoleId }
        every { iamRoleService.create(tenantId, match { it.name == "LENDER" }) } returns
            mockk { every { id } returns lenderRoleId }

        // One OWNER user
        val userId = UUID.randomUUID()
        val appUser = mockk<com.credilink.entity.User> {
            every { id } returns userId
            every { email } returns "owner@test.com"
            every { role } returns Role.OWNER
        }
        every { appUserRepository.findByTenantId(tenantId) } returns listOf(appUser)

        // IAM user exists with no roles
        val iamUser = mockk<User> {
            every { id } returns userId
            every { roles } returns mutableSetOf()
        }
        every { iamUserRepository.findByTenantIdAndEmail(tenantId, "owner@test.com") } returns iamUser

        migrator.migrate()

        // 3 roles created
        verify(exactly = 3) { iamRoleService.create(tenantId, any()) }
        // 1 role assigned
        verify { iamUserService.assignRole(tenantId, userId, ownerRoleId) }
    }

    @Test
    fun `skips existing roles (idempotent)`() {
        val tenant = mockk<com.credilink.entity.Tenant> { every { id } returns tenantId }
        every { appTenantRepository.findAll() } returns listOf(tenant)

        // All roles already exist
        val existingRole = mockk<dev.mpofusindie.iam.model.Role> { every { id } returns ownerRoleId }
        every { iamRoleRepository.findByTenantIdAndName(tenantId, any()) } returns existingRole

        every { appUserRepository.findByTenantId(tenantId) } returns emptyList()

        migrator.migrate()

        // No roles created
        verify(exactly = 0) { iamRoleService.create(any(), any()) }
    }

    @Test
    fun `skips when no tenants exist`() {
        every { appTenantRepository.findAll() } returns emptyList()

        migrator.migrate()

        verify(exactly = 0) { iamRoleService.create(any(), any()) }
    }
}
