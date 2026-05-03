package com.credilink.repository

import com.credilink.entity.Lender
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import java.util.UUID

interface LenderRepository : JpaRepository<Lender, UUID>, JpaSpecificationExecutor<Lender> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Lender>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Lender?
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndStatus(tenantId: UUID, status: com.credilink.enums.LenderStatus): Long
    fun existsByLenderCodeAndTenantId(lenderCode: String, tenantId: UUID): Boolean
    fun findAllByIdInAndTenantId(ids: List<UUID>, tenantId: UUID): List<Lender>
    fun findByTenantId(tenantId: UUID): List<Lender>

    // Portfolio-scoped queries
    fun findByTenantIdAndPortfolioId(tenantId: UUID, portfolioId: UUID, pageable: Pageable): Page<Lender>
    fun findByTenantIdAndPortfolioId(tenantId: UUID, portfolioId: UUID): List<Lender>
    fun findByIdAndTenantIdAndPortfolioId(id: UUID, tenantId: UUID, portfolioId: UUID): Lender?
    fun countByPortfolioId(portfolioId: UUID): Long
    fun countByPortfolioIdAndStatus(portfolioId: UUID, status: com.credilink.enums.LenderStatus): Long
    fun findAllByIdInAndTenantIdAndPortfolioId(ids: List<UUID>, tenantId: UUID, portfolioId: UUID): List<Lender>
}
