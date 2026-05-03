package com.credilink.repository

import com.credilink.entity.PortfolioDocumentTemplate
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PortfolioDocumentTemplateRepository : JpaRepository<PortfolioDocumentTemplate, UUID> {
    fun findByPortfolioId(portfolioId: UUID): List<PortfolioDocumentTemplate>
    fun findByPortfolioIdAndDocumentType(portfolioId: UUID, documentType: String): PortfolioDocumentTemplate?
}
