package com.credilink.repository

import com.credilink.entity.PortfolioLifecycleStage
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioLifecycleStageRepository : JpaRepository<PortfolioLifecycleStage, UUID> {
    fun findByPortfolioIdOrderByDisplayOrderAsc(portfolioId: UUID): List<PortfolioLifecycleStage>
    fun findByPortfolioIdAndStage(portfolioId: UUID, stage: String): PortfolioLifecycleStage?
}
