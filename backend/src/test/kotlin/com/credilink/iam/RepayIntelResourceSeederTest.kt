package com.credilink.iam

import dev.mpofusindie.iam.dto.RegisterResourceRequest
import dev.mpofusindie.iam.dto.ResourceResponse
import dev.mpofusindie.iam.service.ResourceService
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.Test
import java.util.UUID

class RepayIntelResourceSeederTest {

    private val appTenantRepository = mockk<com.credilink.repository.TenantRepository>()
    private val resourceService = mockk<ResourceService>(relaxed = true)
    private val seeder = RepayIntelResourceSeeder(appTenantRepository, resourceService)

    @Test
    fun `registers all 8 domain resources for each tenant`() {
        val tenantId = UUID.randomUUID()
        val tenant = mockk<com.credilink.entity.Tenant> { every { id } returns tenantId }
        every { appTenantRepository.findAll() } returns listOf(tenant)

        seeder.seed()

        // 8 resources: lenders, loans, repayments, payments, tasks, reports, analytics, auditlogs
        verify(exactly = 8) { resourceService.registerIfAbsent(tenantId, any()) }

        // Verify specific resource
        verify { resourceService.registerIfAbsent(tenantId, match<RegisterResourceRequest> {
            it.code == "lenders" && it.actionCodes.contains("View List")
        }) }
        verify { resourceService.registerIfAbsent(tenantId, match<RegisterResourceRequest> {
            it.code == "loans" && it.actionCodes.contains("Change Status")
        }) }
    }

    @Test
    fun `skips when no tenants exist`() {
        every { appTenantRepository.findAll() } returns emptyList()

        seeder.seed()

        verify(exactly = 0) { resourceService.registerIfAbsent(any(), any()) }
    }

    @Test
    fun `handles resource registration failure gracefully`() {
        val tenantId = UUID.randomUUID()
        val tenant = mockk<com.credilink.entity.Tenant> { every { id } returns tenantId }
        every { appTenantRepository.findAll() } returns listOf(tenant)
        every { resourceService.registerIfAbsent(any(), any()) } throws RuntimeException("DB error")

        // Should not throw
        seeder.seed()
    }
}
