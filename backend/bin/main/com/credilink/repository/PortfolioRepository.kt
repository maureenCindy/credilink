package com.credilink.repository

import com.credilink.entity.Portfolio
import com.credilink.enums.PortfolioStatus
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.math.BigDecimal
import java.util.UUID

interface PortfolioRepository : JpaRepository<Portfolio, UUID> {
    fun findByTenantId(tenantId: UUID): List<Portfolio>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Portfolio?
    fun findByTenantIdAndStatus(tenantId: UUID, status: PortfolioStatus): List<Portfolio>
    fun countByTenantIdAndStatusNot(tenantId: UUID, status: PortfolioStatus): Long
    fun findByTenantIdAndIsSampleTrue(tenantId: UUID): Portfolio?

    @Query("SELECT COALESCE(SUM(p.incomeAllocationRatio), 0) FROM Portfolio p WHERE p.tenantId = :tenantId AND p.status <> :excludeStatus AND p.id <> :excludeId")
    fun sumIncomeAllocationExcluding(@Param("tenantId") tenantId: UUID, @Param("excludeStatus") excludeStatus: PortfolioStatus, @Param("excludeId") excludeId: UUID): BigDecimal

    /** Sum across every non-archived portfolio. Used at create time (no portfolio yet to exclude). */
    @Query("SELECT COALESCE(SUM(p.incomeAllocationRatio), 0) FROM Portfolio p WHERE p.tenantId = :tenantId AND p.status <> :excludeStatus")
    fun sumIncomeAllocation(@Param("tenantId") tenantId: UUID, @Param("excludeStatus") excludeStatus: PortfolioStatus): BigDecimal
}
