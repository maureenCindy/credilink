package com.credilink.repository

import com.credilink.entity.TenantEmailConfig
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface TenantEmailConfigRepository : JpaRepository<TenantEmailConfig, UUID> {
    fun findByTenantId(tenantId: UUID): TenantEmailConfig?
}
