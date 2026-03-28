package com.credilink.repository

import com.credilink.entity.Portfolio
import com.credilink.enums.PortfolioStatus
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioRepository : JpaRepository<Portfolio, UUID> {
    fun findByTenantId(tenantId: UUID): List<Portfolio>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Portfolio?
    fun findByTenantIdAndStatus(tenantId: UUID, status: PortfolioStatus): List<Portfolio>
    fun countByTenantIdAndStatusNot(tenantId: UUID, status: PortfolioStatus): Long
    fun findByTenantIdAndIsSampleTrue(tenantId: UUID): Portfolio?
}
