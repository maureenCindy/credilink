package com.credilink.repository

import com.credilink.entity.Payment
import com.credilink.enums.PaymentStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PaymentRepository : JpaRepository<Payment, UUID> {
    fun findByTenantId(tenantId: UUID, pageable: Pageable): Page<Payment>
    fun findByTenantIdAndStatus(tenantId: UUID, status: PaymentStatus, pageable: Pageable): Page<Payment>
    fun findByRepaymentScheduleId(repaymentScheduleId: UUID): List<Payment>
    fun findByLoanId(loanId: UUID): List<Payment>
}
