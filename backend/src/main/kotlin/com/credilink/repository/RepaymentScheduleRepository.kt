package com.credilink.repository

import com.credilink.entity.RepaymentSchedule
import com.credilink.enums.RepaymentStatus
import org.springframework.data.jpa.repository.JpaRepository
import java.time.LocalDate
import java.util.UUID

interface RepaymentScheduleRepository : JpaRepository<RepaymentSchedule, UUID> {
    fun findByLoanIdOrderByPeriodNumber(loanId: UUID): List<RepaymentSchedule>
    fun findByLoanIdAndTenantId(loanId: UUID, tenantId: UUID): List<RepaymentSchedule>
    fun findByDueDateBeforeAndStatus(date: LocalDate, status: RepaymentStatus): List<RepaymentSchedule>
    fun findByDueDateBetweenAndStatus(start: LocalDate, end: LocalDate, status: RepaymentStatus): List<RepaymentSchedule>
    fun countByTenantIdAndStatus(tenantId: UUID, status: RepaymentStatus): Long
    fun countByTenantId(tenantId: UUID): Long
    fun countByTenantIdAndStatusAndDueDateBefore(tenantId: UUID, status: RepaymentStatus, date: LocalDate): Long
}
