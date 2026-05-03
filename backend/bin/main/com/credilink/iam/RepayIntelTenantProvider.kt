package com.credilink.iam

import com.credilink.repository.TenantRepository
import dev.mpofusindie.iam.spi.IamTenantProvider
import dev.mpofusindie.iam.spi.IamTenantView
import org.springframework.stereotype.Component
import java.util.UUID

/**
 * Bridges RepayIntel's tenants table to IAM's auth service.
 *
 * IAM calls this SPI instead of querying its own iam_tenants table.
 * RepayIntel's `tenants` table is the single source of truth.
 */
@Component
class RepayIntelTenantProvider(
    private val tenantRepository: TenantRepository
) : IamTenantProvider {

    override fun findBySlug(slug: String): IamTenantView? {
        val tenant = tenantRepository.findBySlug(slug) ?: return null
        return object : IamTenantView {
            override val id = tenant.id!!
            override val name = tenant.name ?: ""
            override val slug = tenant.slug ?: ""
            override val isActive = tenant.status?.name != "DISABLED"
        }
    }

    override fun findById(id: UUID): IamTenantView? {
        val tenant = tenantRepository.findById(id).orElse(null) ?: return null
        return object : IamTenantView {
            override val id = tenant.id!!
            override val name = tenant.name ?: ""
            override val slug = tenant.slug ?: ""
            override val isActive = tenant.status?.name != "DISABLED"
        }
    }
}
