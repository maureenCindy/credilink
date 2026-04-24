package com.credilink.repository

import com.credilink.entity.RepaymentModelConfig
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface RepaymentModelConfigRepository : JpaRepository<RepaymentModelConfig, UUID> {
    fun findByPortfolioIdAndTenantId(portfolioId: UUID, tenantId: UUID): List<RepaymentModelConfig>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): RepaymentModelConfig?
    fun existsByPortfolioIdAndNameAndTenantId(portfolioId: UUID, name: String, tenantId: UUID): Boolean
}
