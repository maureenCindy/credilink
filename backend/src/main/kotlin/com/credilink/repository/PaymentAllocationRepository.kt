package com.credilink.repository

import com.credilink.entity.PaymentAllocation
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface PaymentAllocationRepository : JpaRepository<PaymentAllocation, UUID> {
    fun findByPaymentId(paymentId: UUID): List<PaymentAllocation>
    fun findByRepaymentScheduleId(repaymentScheduleId: UUID): List<PaymentAllocation>
    fun deleteByPaymentId(paymentId: UUID)
}
