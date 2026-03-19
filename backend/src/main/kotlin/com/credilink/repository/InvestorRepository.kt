package com.credilink.repository

import com.credilink.entity.Investor
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import java.util.UUID

interface InvestorRepository : JpaRepository<Investor, UUID>, JpaSpecificationExecutor<Investor> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Investor>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Investor?
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndStatus(tenantId: UUID, status: com.credilink.enums.InvestorStatus): Long
    fun existsByInvestorCodeAndTenantId(investorCode: String, tenantId: UUID): Boolean
    fun findAllByIdInAndTenantId(ids: List<UUID>, tenantId: UUID): List<Investor>
    fun findByTenantId(tenantId: UUID): List<Investor>
}
