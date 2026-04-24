package com.credilink.repository

import com.credilink.entity.InterestModelConfig
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface InterestModelConfigRepository : JpaRepository<InterestModelConfig, UUID> {
    fun findByPortfolioIdAndTenantId(portfolioId: UUID, tenantId: UUID): List<InterestModelConfig>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): InterestModelConfig?
    fun existsByPortfolioIdAndNameAndTenantId(portfolioId: UUID, name: String, tenantId: UUID): Boolean
}
