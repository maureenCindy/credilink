package com.credilink.repository

import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.RepaymentStatus
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

interface RepaymentScheduleRepository : JpaRepository<RepaymentSchedule, UUID> {

    @Query("SELECT r FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId")
    fun findByTenantId(@Param("tenantId") tenantId: UUID): List<RepaymentSchedule>

    fun findByLoanIdOrderByPeriodNumber(loanId: UUID): List<RepaymentSchedule>
    fun findByLoanIdInOrderByLoanIdAscPeriodNumberAsc(loanIds: Collection<UUID>): List<RepaymentSchedule>

    @Query("SELECT r FROM RepaymentSchedule r WHERE r.loan.id = :loanId AND r.loan.tenantId = :tenantId")
    fun findByLoanIdAndTenantId(@Param("loanId") loanId: UUID, @Param("tenantId") tenantId: UUID): List<RepaymentSchedule>

    fun findByDueDateBeforeAndStatus(date: LocalDate, status: RepaymentStatus): List<RepaymentSchedule>
    fun findByDueDateAndStatus(date: LocalDate, status: RepaymentStatus): List<RepaymentSchedule>
    fun findByDueDateBetweenAndStatus(start: LocalDate, end: LocalDate, status: RepaymentStatus): List<RepaymentSchedule>

    @Query("SELECT COUNT(r) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status")
    fun countByTenantIdAndStatus(@Param("tenantId") tenantId: UUID, @Param("status") status: RepaymentStatus): Long

    @Query("SELECT COUNT(r) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId")
    fun countByTenantId(@Param("tenantId") tenantId: UUID): Long

    @Query("SELECT COUNT(r) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.dueDate < :date")
    fun countByTenantIdAndStatusAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("date") date: LocalDate
    ): Long

    @Query("SELECT COALESCE(SUM(r.expectedAmount), 0) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.dueDate BETWEEN :start AND :end")
    fun sumExpectedAmountByTenantIdAndStatusAndDueDateBetween(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("start") start: LocalDate,
        @Param("end") end: LocalDate
    ): BigDecimal?

    @Query("SELECT COUNT(r) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.dueDate BETWEEN :start AND :end")
    fun countByTenantIdAndStatusAndDueDateBetween(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("start") start: LocalDate,
        @Param("end") end: LocalDate
    ): Int

    @Query("SELECT COALESCE(SUM(r.expectedAmount), 0) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.dueDate < :date")
    fun sumExpectedAmountByTenantIdAndStatusAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("date") date: LocalDate
    ): BigDecimal?

    @Query("SELECT r.loan.id, COUNT(r), SUM(CASE WHEN r.status = com.credilink.enums.RepaymentStatus.PAID THEN 1 ELSE 0 END) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.loan.id IN :loanIds AND r.dueDate <= :today GROUP BY r.loan.id")
    fun countTotalAndPaidByTenantIdAndLoanIds(
        @Param("tenantId") tenantId: UUID,
        @Param("loanIds") loanIds: List<UUID>,
        @Param("today") today: LocalDate
    ): List<Array<Any>>

    @Query("SELECT COUNT(r) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status IN :statuses")
    fun countByTenantIdAndStatusIn(@Param("tenantId") tenantId: UUID, @Param("statuses") statuses: List<RepaymentStatus>): Long

    @Query("SELECT r FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.dueDate BETWEEN :start AND :end")
    fun findByTenantIdAndDueDateBetween(@Param("tenantId") tenantId: UUID, @Param("start") start: LocalDate, @Param("end") end: LocalDate): List<RepaymentSchedule>

    @Query("SELECT r FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status")
    fun findByTenantIdAndStatus(@Param("tenantId") tenantId: UUID, @Param("status") status: RepaymentStatus): List<RepaymentSchedule>

    fun countByLoanIdAndStatus(loanId: UUID, status: RepaymentStatus): Long

    @Query("SELECT r FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.dueDate < :date")
    fun findByTenantIdAndStatusAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("date") date: LocalDate
    ): List<RepaymentSchedule>

    @Query("SELECT COALESCE(SUM(r.expectedAmount), 0) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status IN :statuses AND r.dueDate < :date")
    fun sumOutstandingByTenantIdAndStatusInAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<RepaymentStatus>,
        @Param("date") date: LocalDate
    ): BigDecimal?

    @Query("SELECT COALESCE(SUM(r.expectedAmount), 0) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status IN :statuses AND r.dueDate < :date")
    fun sumUnpaidAmountByTenantIdAndStatusInAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<RepaymentStatus>,
        @Param("date") date: LocalDate
    ): BigDecimal?

    @Query("SELECT COUNT(r) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status IN :statuses AND r.dueDate < :date")
    fun countByTenantIdAndStatusInAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<RepaymentStatus>,
        @Param("date") date: LocalDate
    ): Long

    @Query("SELECT COALESCE(SUM(r.expectedAmount), 0) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.dueDate <= :date")
    fun sumExpectedAmountByTenantIdAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("date") date: LocalDate
    ): BigDecimal?

    @Query("SELECT r FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status IN :statuses AND r.dueDate < :date ORDER BY r.dueDate ASC")
    fun findByTenantIdAndStatusInAndDueDateBeforeOrderByDueDateAsc(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<RepaymentStatus>,
        @Param("date") date: LocalDate
    ): List<RepaymentSchedule>

    @Query("SELECT COALESCE(SUM(r.expectedAmount), 0) FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.loan.id IN :loanIds")
    fun sumExpectedAmountByTenantIdAndStatusAndLoanIds(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("loanIds") loanIds: List<UUID>
    ): BigDecimal?

    // ── Combined aggregate queries to reduce round-trips ──

    /** Returns [unpaidAmount, count] for overdue repayments in a single query. */
    @Query(
        "SELECT COALESCE(SUM(r.expectedAmount), 0), COUNT(r) " +
        "FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status IN :statuses AND r.dueDate < :date"
    )
    fun sumUnpaidAndCountByTenantIdAndStatusInAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("statuses") statuses: List<RepaymentStatus>,
        @Param("date") date: LocalDate
    ): Array<Any>

    /** Returns [expectedAmount, count] for pending repayments in a date range in a single query. */
    @Query(
        "SELECT COALESCE(SUM(r.expectedAmount), 0), COUNT(r) " +
        "FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.status = :status AND r.dueDate BETWEEN :start AND :end"
    )
    fun sumExpectedAndCountByTenantIdAndStatusAndDueDateBetween(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: RepaymentStatus,
        @Param("start") start: LocalDate,
        @Param("end") end: LocalDate
    ): Array<Any>

    /** Returns [totalExpected, paidCount] for collection rate calculation in a single query. Uses expectedAmount of PAID schedules as proxy for collected. */
    @Query(
        "SELECT COALESCE(SUM(r.expectedAmount), 0), COALESCE(SUM(CASE WHEN r.status = com.credilink.enums.RepaymentStatus.PAID THEN r.expectedAmount ELSE 0 END), 0) " +
        "FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId AND r.dueDate <= :date"
    )
    fun sumExpectedAndCollectedByTenantIdAndDueDateBefore(
        @Param("tenantId") tenantId: UUID,
        @Param("date") date: LocalDate
    ): Array<Any>

    /** Returns [totalCount, paidCount] for count-based collection rate in a single query. */
    @Query(
        "SELECT COUNT(r), SUM(CASE WHEN r.status = com.credilink.enums.RepaymentStatus.PAID THEN 1 ELSE 0 END) " +
        "FROM RepaymentSchedule r WHERE r.loan.tenantId = :tenantId"
    )
    fun countTotalAndPaidByTenantId(
        @Param("tenantId") tenantId: UUID
    ): Array<Any>

    /**
     * Forecast bands: returns rows of [bandIndex, expectedAmount, count] grouped by date band.
     * Band 0 = start..+30d, Band 1 = +31..+60d, Band 2 = +61..+90d.
     * Uses native query with subquery to avoid PostgreSQL GROUP BY / CASE parameter mismatch.
     * Joins through loans table since tenant_id is no longer on repayment_schedules.
     */
    @Query(
        value = """
            SELECT sub.band, COALESCE(SUM(sub.expected_amount), 0), COUNT(*)
            FROM (
                SELECT
                    CASE
                        WHEN rs.due_date BETWEEN :b0Start AND :b0End THEN 0
                        WHEN rs.due_date BETWEEN :b1Start AND :b1End THEN 1
                        WHEN rs.due_date BETWEEN :b2Start AND :b2End THEN 2
                    END AS band,
                    rs.expected_amount
                FROM repayment_schedules rs
                JOIN loans l ON rs.loan_id = l.id
                WHERE l.tenant_id = CAST(:tenantId AS uuid) AND rs.status = :status
                  AND rs.due_date BETWEEN :b0Start AND :b2End
            ) sub
            WHERE sub.band IS NOT NULL
            GROUP BY sub.band
        """,
        nativeQuery = true
    )
    fun sumExpectedAndCountByBands(
        @Param("tenantId") tenantId: UUID,
        @Param("status") status: String,
        @Param("b0Start") b0Start: LocalDate,
        @Param("b0End") b0End: LocalDate,
        @Param("b1Start") b1Start: LocalDate,
        @Param("b1End") b1End: LocalDate,
        @Param("b2Start") b2Start: LocalDate,
        @Param("b2End") b2End: LocalDate
    ): List<Array<Any>>
}
