package com.credilink.iam

import com.credilink.entity.StaffGroup
import dev.mpofusindie.iam.model.Action
import dev.mpofusindie.iam.model.Resource
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import java.util.UUID

class StaffGroupMigratorTest {

    private val appTenantRepository = mockk<com.credilink.repository.TenantRepository>()
    private val staffGroupRepository = mockk<com.credilink.repository.StaffGroupRepository>()
    private val groupService = mockk<dev.mpofusindie.iam.service.GroupService>(relaxed = true)
    private val roleService = mockk<dev.mpofusindie.iam.service.RoleService>(relaxed = true)
    private val permissionService = mockk<dev.mpofusindie.iam.service.PermissionService>(relaxed = true)
    private val iamGroupRepository = mockk<dev.mpofusindie.iam.repository.GroupRepository>()
    private val iamResourceRepository = mockk<dev.mpofusindie.iam.repository.ResourceRepository>()
    private val iamActionRepository = mockk<dev.mpofusindie.iam.repository.ActionRepository>()

    private lateinit var migrator: StaffGroupMigrator
    private val tenantId = UUID.randomUUID()

    @BeforeEach
    fun setup() {
        migrator = StaffGroupMigrator(
            appTenantRepository, staffGroupRepository, groupService, roleService,
            permissionService, iamGroupRepository, iamResourceRepository, iamActionRepository
        )
    }

    @Test
    fun `migrates StaffGroup to IAM group with permissions`() {
        val tenant = mockk<com.credilink.entity.Tenant> { every { id } returns tenantId }
        every { appTenantRepository.findAll() } returns listOf(tenant)

        val sg = mockk<StaffGroup> {
            every { name } returns "Loan Officers"
            every { description } returns "Can manage loans"
            every { featureAccess } returns mapOf(
                "loans" to mapOf("enabled" to true, "actions" to listOf("View List", "Create")),
                "lenders" to mapOf("enabled" to false, "actions" to listOf("View List"))
            )
        }
        every { staffGroupRepository.findByTenantId(tenantId) } returns listOf(sg)

        // Not yet migrated
        every { iamGroupRepository.findByTenantIdAndName(tenantId, "Loan Officers") } returns null

        // Group + role creation
        val groupId = UUID.randomUUID()
        val roleId = UUID.randomUUID()
        every { groupService.create(any(), any()) } returns mockk { every { id } returns groupId }
        every { roleService.create(any(), any()) } returns mockk { every { id } returns roleId }

        // Resource and action lookups
        val loansResource = mockk<Resource> { every { id } returns UUID.randomUUID() }
        every { iamResourceRepository.findByTenantIdAndCode(tenantId, "loans") } returns loansResource
        every { iamResourceRepository.findByTenantIdAndCode(tenantId, "lenders") } returns null // disabled, won't be looked up

        val viewListAction = mockk<Action> { every { id } returns UUID.randomUUID() }
        val createAction = mockk<Action> { every { id } returns UUID.randomUUID() }
        every { iamActionRepository.findByCode("View List") } returns viewListAction
        every { iamActionRepository.findByCode("Create") } returns createAction

        // Permission creation
        every { permissionService.create(any(), any()) } returns mockk { every { id } returns UUID.randomUUID() }

        migrator.migrate()

        // Group and role created
        verify { groupService.create(tenantId, any()) }
        verify { roleService.create(tenantId, any()) }
        // 2 permissions for loans (View List, Create), 0 for lenders (disabled)
        verify(exactly = 2) { permissionService.create(tenantId, any()) }
        // Role assigned to group
        verify { groupService.assignRole(tenantId, groupId, roleId) }
    }

    @Test
    fun `skips already migrated groups`() {
        val tenant = mockk<com.credilink.entity.Tenant> { every { id } returns tenantId }
        every { appTenantRepository.findAll() } returns listOf(tenant)

        val sg = mockk<StaffGroup> { every { name } returns "Existing Group" }
        every { staffGroupRepository.findByTenantId(tenantId) } returns listOf(sg)
        every { iamGroupRepository.findByTenantIdAndName(tenantId, "Existing Group") } returns mockk()

        migrator.migrate()

        verify(exactly = 0) { groupService.create(any(), any()) }
    }
}
