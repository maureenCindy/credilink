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
    fun findByLenderIdAndTenantId(lenderId: UUID, tenantId: UUID): List<Loan>
    fun findByLenderIdAndTenantId(lenderId: UUID, tenantId: UUID, pageable: Pageable): Page<Loan>
    fun findByLenderIdInAndTenantId(lenderIds: Collection<UUID>, tenantId: UUID): List<Loan>
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndStatusNot(tenantId: UUID, status: LoanStatus): Long
    fun countByTenantIdAndStatus(tenantId: UUID, status: LoanStatus): Long
    fun countByTenantIdAndStatusIn(tenantId: UUID, statuses: List<LoanStatus>): Long

    @Query("SELECT COUNT(l) FROM Loan l WHERE l.tenantId = :tenantId AND l.portfolio.id = :portfolioId AND l.status = :status")
    fun countByTenantIdAndPortfolioIdAndStatus(@Param("tenantId") tenantId: UUID, @Param("portfolioId") portfolioId: UUID, @Param("status") status: LoanStatus): Long
    fun existsByLoanCodeAndTenantId(loanCode: String, tenantId: UUID): Boolean
    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<Loan>

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l WHERE l.tenantId = :tenantId AND l.status <> :status")
    fun sumPrincipalAmountByTenantIdAndStatusNot(@Param("tenantId") tenantId: UUID, @Param("status") status: LoanStatus): BigDecimal?

    fun findByTenantIdAndStatusNot(tenantId: UUID, status: LoanStatus): List<Loan>

    @Query("SELECT l FROM Loan l JOIN FETCH l.lender WHERE l.tenantId = :tenantId AND l.status <> :status")
    fun findByTenantIdAndStatusNotWithLender(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: LoanStatus
    ): List<Loan>

    @Query("SELECT l FROM Loan l JOIN FETCH l.lender WHERE l.tenantId = :tenantId AND l.status IN :statuses")
    fun findByTenantIdAndStatusInWithLender(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<LoanStatus>
    ): List<Loan>

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l WHERE l.tenantId = :tenantId AND l.status IN :statuses")
    fun sumPrincipalByTenantIdAndStatusIn(@Param("tenantId") tenantId: UUID, @Param("statuses") statuses: List<LoanStatus>): BigDecimal?

    @Query("SELECT l FROM Loan l JOIN FETCH l.lender WHERE l.tenantId = :tenantId AND l.lender.id = :lenderId")
    fun findByTenantIdAndLenderIdWithLender(
        @Param("tenantId") tenantId: UUID,
        @Param("lenderId") lenderId: UUID
    ): List<Loan>

    @Query("SELECT l FROM Loan l JOIN FETCH l.lender WHERE l.tenantId = :tenantId AND l.status IN :statuses AND l.disbursementDate BETWEEN :start AND :end")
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

    // Portfolio-scoped queries
    fun findByTenantIdAndPortfolioId(tenantId: UUID, portfolioId: UUID, pageable: Pageable): Page<Loan>
    fun findByIdAndTenantIdAndPortfolioId(id: UUID, tenantId: UUID, portfolioId: UUID): Loan?
    fun findByLenderIdAndTenantIdAndPortfolioId(lenderId: UUID, tenantId: UUID, portfolioId: UUID): List<Loan>
    fun countByPortfolioId(portfolioId: UUID): Long
    fun countByPortfolioIdAndStatusNot(portfolioId: UUID, status: com.credilink.enums.LoanStatus): Long
    fun countByPortfolioIdAndStatusIn(portfolioId: UUID, statuses: List<com.credilink.enums.LoanStatus>): Long
    fun findByPortfolioIdAndStatus(portfolioId: UUID, status: com.credilink.enums.LoanStatus): List<Loan>
    fun existsByLoanProductId(loanProductId: UUID): Boolean

    /** Sum principal of ACTIVE loans for a lender within a portfolio. */
    @Query(
        "SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l " +
        "WHERE l.portfolio.id = :portfolioId AND l.lender.id = :lenderId AND l.status = :status"
    )
    fun sumPrincipalByPortfolioIdAndLenderIdAndStatus(
        @Param("portfolioId") portfolioId: UUID,
        @Param("lenderId") lenderId: UUID,
        @Param("status") status: LoanStatus
    ): BigDecimal?

    /** Count of ACTIVE loans for a lender within a portfolio. */
    fun countByPortfolioIdAndLenderIdAndStatus(portfolioId: UUID, lenderId: UUID, status: LoanStatus): Long

    /** Sum principal of all ACTIVE loans within a portfolio. */
    @Query(
        "SELECT COALESCE(SUM(l.principalAmount), 0) FROM Loan l " +
        "WHERE l.portfolio.id = :portfolioId AND l.status = :status"
    )
    fun sumPrincipalByPortfolioIdAndStatus(
        @Param("portfolioId") portfolioId: UUID,
        @Param("status") status: LoanStatus
    ): BigDecimal?
}
