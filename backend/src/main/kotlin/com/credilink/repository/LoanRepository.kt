package com.credilink.repository

import com.credilink.entity.Loan
import com.credilink.enums.LoanStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.math.BigDecimal
import java.util.UUID

interface LoanRepository : JpaRepository<Loan, UUID>, JpaSpecificationExecutor<Loan> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Loan>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Loan?
    fun findByInvestorIdAndTenantId(investorId: UUID, tenantId: UUID): List<Loan>
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndStatusNot(tenantId: UUID, status: LoanStatus): Long
    fun countByTenantIdAndStatus(tenantId: UUID, status: LoanStatus): Long
    fun existsByLoanCodeAndTenantId(loanCode: String, tenantId: UUID): Boolean
    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<Loan>

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l WHERE l.tenantId = :tenantId AND l.status <> :status")
    fun sumPrincipalAmountByTenantIdAndStatusNot(@Param("tenantId") tenantId: UUID, @Param("status") status: LoanStatus): BigDecimal?

    fun countByTenantIdAndCreatedBy(tenantId: UUID, createdBy: UUID): Long
    fun countByTenantIdAndCreatedByAndStatusNot(tenantId: UUID, createdBy: UUID, status: LoanStatus): Long
    fun findByTenantIdAndCreatedByOrderByCreatedAtDesc(tenantId: UUID, createdBy: UUID, pageable: Pageable): Page<Loan>
}
