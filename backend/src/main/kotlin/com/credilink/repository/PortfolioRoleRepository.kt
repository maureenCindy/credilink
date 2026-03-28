package com.credilink.repository

import com.credilink.entity.PortfolioRole
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioRoleRepository : JpaRepository<PortfolioRole, UUID> {
    fun findByPortfolioId(portfolioId: UUID): List<PortfolioRole>
    fun findByPortfolioIdAndName(portfolioId: UUID, name: String): PortfolioRole?
    fun findByPortfolioIdAndIsSystemTrue(portfolioId: UUID): List<PortfolioRole>
}
