package com.credilink.repository

import com.credilink.entity.Payment
import com.credilink.enums.PaymentStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.math.BigDecimal
import java.time.Instant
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

    /** Sum and count for the summary endpoint (across all VERIFIED + RECORDED). */
    @Query(
        "SELECT COALESCE(SUM(p.amount), 0) FROM Payment p " +
        "WHERE p.tenantId = :tenantId AND p.status IN :statuses"
    )
    fun sumAmountByTenantIdAndStatusIn(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<PaymentStatus>,
    ): BigDecimal

    @Query(
        "SELECT COALESCE(SUM(p.amount), 0) FROM Payment p " +
        "WHERE p.tenantId = :tenantId AND p.status IN :statuses " +
        "AND p.paymentDate BETWEEN :start AND :end"
    )
    fun sumAmountByTenantIdAndStatusInAndPaymentDateBetween(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<PaymentStatus>,
        @Param("start") start: java.time.LocalDate,
        @Param("end") end: java.time.LocalDate,
    ): BigDecimal

    fun countByTenantIdAndStatusIn(tenantId: UUID, statuses: List<PaymentStatus>): Long
}
