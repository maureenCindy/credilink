package com.credilink.repository

import com.credilink.entity.Investor
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface InvestorRepository : JpaRepository<Investor, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Investor>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Investor?
    fun countByTenantId(tenantId: UUID): Long
    fun existsByInvestorCodeAndTenantId(investorCode: String, tenantId: UUID): Boolean
}
