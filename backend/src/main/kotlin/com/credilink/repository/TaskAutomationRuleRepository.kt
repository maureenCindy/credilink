package com.credilink.repository

import com.credilink.entity.TaskAutomationRule
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface TaskAutomationRuleRepository : JpaRepository<TaskAutomationRule, UUID> {
    fun findByPortfolioIdOrderByCreatedAtAsc(portfolioId: UUID): List<TaskAutomationRule>
    fun deleteByIdAndPortfolioId(id: UUID, portfolioId: UUID)
}
