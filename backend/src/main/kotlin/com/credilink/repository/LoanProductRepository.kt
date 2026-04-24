package com.credilink.repository

import com.credilink.entity.LoanProduct
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface LoanProductRepository : JpaRepository<LoanProduct, UUID> {
    fun findByPortfolioIdAndTenantId(portfolioId: UUID, tenantId: UUID): List<LoanProduct>
    fun findByPortfolioIdAndTenantIdAndIsActiveTrue(portfolioId: UUID, tenantId: UUID): List<LoanProduct>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): LoanProduct?
    fun existsByPortfolioIdAndNameAndTenantId(portfolioId: UUID, name: String, tenantId: UUID): Boolean
    fun existsByInterestModelId(interestModelId: UUID): Boolean
    fun existsByRepaymentModelId(repaymentModelId: UUID): Boolean
}
