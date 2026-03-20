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
import java.time.LocalDate
import java.util.UUID

interface LoanRepository : JpaRepository<Loan, UUID>, JpaSpecificationExecutor<Loan> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Loan>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Loan?
    fun findByInvestorIdAndTenantId(investorId: UUID, tenantId: UUID): List<Loan>
    fun findByInvestorIdInAndTenantId(investorIds: Collection<UUID>, tenantId: UUID): List<Loan>
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndStatusNot(tenantId: UUID, status: LoanStatus): Long
    fun countByTenantIdAndStatus(tenantId: UUID, status: LoanStatus): Long
    fun countByTenantIdAndStatusIn(tenantId: UUID, statuses: List<LoanStatus>): Long
    fun existsByLoanCodeAndTenantId(loanCode: String, tenantId: UUID): Boolean
    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<Loan>

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l WHERE l.tenantId = :tenantId AND l.status <> :status")
    fun sumPrincipalAmountByTenantIdAndStatusNot(@Param("tenantId") tenantId: UUID, @Param("status") status: LoanStatus): BigDecimal?

    fun findByTenantIdAndStatusNot(tenantId: UUID, status: LoanStatus): List<Loan>

    @Query("SELECT l FROM Loan l JOIN FETCH l.investor WHERE l.tenantId = :tenantId AND l.status <> :status")
    fun findByTenantIdAndStatusNotWithInvestor(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: LoanStatus
    ): List<Loan>

    @Query("SELECT l FROM Loan l JOIN FETCH l.investor WHERE l.tenantId = :tenantId AND l.status IN :statuses")
    fun findByTenantIdAndStatusInWithInvestor(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<LoanStatus>
    ): List<Loan>

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l WHERE l.tenantId = :tenantId AND l.status IN :statuses")
    fun sumPrincipalByTenantIdAndStatusIn(@Param("tenantId") tenantId: UUID, @Param("statuses") statuses: List<LoanStatus>): BigDecimal?

    @Query("SELECT l FROM Loan l JOIN FETCH l.investor WHERE l.tenantId = :tenantId AND l.investor.id = :investorId")
    fun findByTenantIdAndInvestorIdWithInvestor(
        @Param("tenantId") tenantId: UUID,
        @Param("investorId") investorId: UUID
    ): List<Loan>

    @Query("SELECT l FROM Loan l JOIN FETCH l.investor WHERE l.tenantId = :tenantId AND l.status IN :statuses AND l.disbursementDate BETWEEN :start AND :end")
    fun findDisbursedBetween(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<LoanStatus>,
        @Param("start") start: LocalDate,
        @Param("end") end: LocalDate
    ): List<Loan>

    fun countByTenantIdAndCreatedBy(tenantId: UUID, createdBy: UUID): Long
    fun countByTenantIdAndCreatedByAndStatusNot(tenantId: UUID, createdBy: UUID, status: LoanStatus): Long
    fun findByTenantIdAndCreatedByOrderByCreatedAtDesc(tenantId: UUID, createdBy: UUID, pageable: Pageable): Page<Loan>

    /** Loans with maturityDate in range, excluding given status — for calendar maturity events. */
    fun findByTenantIdAndMaturityDateBetweenAndStatusNot(
        tenantId: UUID, start: LocalDate, end: LocalDate, status: LoanStatus
    ): List<Loan>

    /** Returns [totalCount, activeCount (status != excludeStatus)] in a single query. */
    @Query(
        "SELECT COUNT(l), SUM(CASE WHEN l.status <> :excludeStatus THEN 1 ELSE 0 END) " +
        "FROM Loan l WHERE l.tenantId = :tenantId AND l.createdBy = :createdBy"
    )
    fun countTotalAndActiveByTenantIdAndCreatedBy(
        @Param("tenantId") tenantId: UUID,
        @Param("createdBy") createdBy: UUID,
        @Param("excludeStatus") excludeStatus: LoanStatus
    ): Array<Any>
}
