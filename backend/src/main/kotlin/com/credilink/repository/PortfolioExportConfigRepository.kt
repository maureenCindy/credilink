package com.credilink.repository

import com.credilink.entity.PortfolioExportConfig
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioExportConfigRepository : JpaRepository<PortfolioExportConfig, UUID> {
    fun findByPortfolioIdAndReportType(portfolioId: UUID, reportType: String): PortfolioExportConfig?
    fun findByPortfolioId(portfolioId: UUID): List<PortfolioExportConfig>
}
