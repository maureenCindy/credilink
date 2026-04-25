package com.credilink.repository

import com.credilink.entity.PortfolioBudgetHistory
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.time.Instant
import java.util.UUID

interface PortfolioBudgetHistoryRepository : JpaRepository<PortfolioBudgetHistory, UUID> {

    /** Get the budget allocation that was effective at the given point in time */
    @Query("SELECT h FROM PortfolioBudgetHistory h WHERE h.portfolioId = :portfolioId AND h.effectiveFrom <= :asOf ORDER BY h.effectiveFrom DESC LIMIT 1")
    fun findEffectiveAt(@Param("portfolioId") portfolioId: UUID, @Param("asOf") asOf: Instant): PortfolioBudgetHistory?

    fun findByPortfolioIdOrderByEffectiveFromDesc(portfolioId: UUID): List<PortfolioBudgetHistory>
}
