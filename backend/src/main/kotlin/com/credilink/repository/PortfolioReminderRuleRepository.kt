package com.credilink.repository

import com.credilink.entity.PortfolioReminderRule
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioReminderRuleRepository : JpaRepository<PortfolioReminderRule, UUID> {
    fun findByPortfolioIdOrderByDaysOffsetAsc(portfolioId: UUID): List<PortfolioReminderRule>
    fun deleteByIdAndPortfolioId(id: UUID, portfolioId: UUID)
}
