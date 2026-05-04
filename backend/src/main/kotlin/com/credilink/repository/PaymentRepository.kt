package com.credilink.repository

import com.credilink.entity.Payment
import com.credilink.enums.PaymentMethod
import com.credilink.enums.PaymentStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

interface PaymentRepository : JpaRepository<Payment, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Payment>
    fun findByTenantIdAndStatus(tenantId: UUID, status: PaymentStatus, pageable: Pageable): Page<Payment>
    fun findByRepaymentScheduleId(repaymentScheduleId: UUID): List<Payment>
    fun findByLoanId(loanId: UUID): List<Payment>
    fun findByLoanIdIn(loanIds: Collection<UUID>): List<Payment>
    fun findByIdAndTenantId(id: UUID, tenantId: UUID): Payment?

    fun countByTenantIdAndStatus(tenantId: UUID, status: PaymentStatus): Long

    fun countByTenantIdAndStatusAndApprovedAtAfter(
        tenantId: UUID, status: PaymentStatus, after: Instant
    ): Long

    @Query(
        "SELECT COALESCE(SUM(p.amount), 0) FROM Payment p " +
        "WHERE p.tenantId = :tenantId AND p.status = :status AND p.approvedAt >= :after"
    )
    fun sumAmountByTenantIdAndStatusAndApprovedAtAfter(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: PaymentStatus,
        @Param("after") after: Instant
    ): BigDecimal

    fun findByTenantIdOrderByCreatedAtDesc(tenantId: UUID, pageable: Pageable): Page<Payment>

    fun findByTenantIdAndPaymentDateBetween(tenantId: UUID, start: java.time.LocalDate, end: java.time.LocalDate): List<Payment>
    fun findByTenantIdAndStatusAndPaymentDateBetween(tenantId: UUID, status: PaymentStatus, start: java.time.LocalDate, end: java.time.LocalDate): List<Payment>

    /** Used by the orphan-proof delete path to refuse to remove a file that's still attached
     *  to a saved Payment. Returns a count rather than the entity to keep the load minimal. */
    fun countByTenantIdAndProofOfPaymentPath(tenantId: UUID, proofOfPaymentPath: String): Long

    /** Paged search across loanCode and paymentReference (case-insensitive). */
    @Query(
        "SELECT p FROM Payment p LEFT JOIN com.credilink.entity.Loan l ON l.id = p.loanId " +
        "WHERE p.tenantId = :tenantId " +
        "AND (LOWER(l.loanCode) LIKE LOWER(CONCAT('%', :search, '%')) " +
        "  OR LOWER(p.paymentReference) LIKE LOWER(CONCAT('%', :search, '%')))"
    )
    fun searchByTenantId(
        @Param("tenantId") tenantId: UUID,
        @Param("search") search: String,
        pageable: Pageable
    ): Page<Payment>

    /**
     * Combined-filter listing for the Payments page. Each filter is nullable so the same query
     * powers the full ladder: free-text search, status pill, method pill, date range, and
     * loan-scope. Done as one query so we don't fan out into N branches in the service for
     * every combination — a JPA Specification would also work but keeps callers harder to read.
     *
     * `search` is non-nullable on purpose: when Hibernate sends a null String through `LOWER(?)`
     * to Postgres, the JDBC driver can't infer the param type and resolves it to `bytea`, which
     * Postgres then can't lower → "function lower(bytea) does not exist". Empty-string sentinel
     * sidesteps the inference and the leading `:search = ''` predicate short-circuits cheaply.
     * Enum/UUID/Date params don't hit this because their `=` comparisons anchor the type.
     */
    @Query(
        """
        SELECT p FROM Payment p LEFT JOIN com.credilink.entity.Loan l ON l.id = p.loanId
        WHERE p.tenantId = :tenantId
          AND (:status IS NULL OR p.status = :status)
          AND (:method IS NULL OR p.paymentMethod = :method)
          AND (:loanId IS NULL OR p.loanId = :loanId)
          AND (:dateFrom IS NULL OR p.paymentDate >= :dateFrom)
          AND (:dateTo IS NULL OR p.paymentDate <= :dateTo)
          AND (
            :search = ''
            OR LOWER(l.loanCode) LIKE LOWER(CONCAT('%', :search, '%'))
            OR LOWER(p.paymentReference) LIKE LOWER(CONCAT('%', :search, '%'))
          )
        """
    )
    fun filterPayments(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: PaymentStatus?,
        @Param("method") method: PaymentMethod?,
        @Param("loanId") loanId: UUID?,
        @Param("dateFrom") dateFrom: LocalDate?,
        @Param("dateTo") dateTo: LocalDate?,
        @Param("search") search: String,
        pageable: Pageable,
    ): Page<Payment>
}
