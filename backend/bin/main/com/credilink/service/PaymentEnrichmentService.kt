package com.credilink.service

import com.credilink.dto.response.PaymentAllocationItem
import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment
import com.credilink.mapper.toResponse
import com.credilink.repository.LoanRepository
import com.credilink.repository.PaymentAllocationRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service

@Service
class PaymentEnrichmentService(
    private val loanRepository: LoanRepository,
    private val userRepository: UserRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val paymentAllocationRepository: PaymentAllocationRepository,
) {

    fun enrichPaymentResponses(payments: List<Payment>): List<PaymentResponse> {
        if (payments.isEmpty()) return emptyList()

        // Batch-fetch loans
        val loanIds = payments.mapNotNull { it.loanId }.distinct()
        val loanMap = if (loanIds.isNotEmpty()) {
            loanRepository.findAllById(loanIds).associateBy { it.id!! }
        } else emptyMap()

        // Batch-fetch users (recorders)
        val userIds = payments.mapNotNull { it.recordedBy }.distinct()
        val userMap = if (userIds.isNotEmpty()) {
            userRepository.findAllById(userIds).associate { it.id!! to "${it.firstName} ${it.lastName}" }
        } else emptyMap()

        // Batch-fetch repayment schedules used by legacy 1:1 + new allocations
        val legacyScheduleIds = payments.mapNotNull { it.repaymentScheduleId }
        val allocations = payments.flatMap { paymentAllocationRepository.findByPaymentId(it.id!!) }
        val allocScheduleIds = allocations.mapNotNull { it.repaymentScheduleId }
        val allScheduleIds = (legacyScheduleIds + allocScheduleIds).distinct()
        val scheduleMap = if (allScheduleIds.isNotEmpty()) {
            repaymentScheduleRepository.findAllById(allScheduleIds).associate { it.id!! to it.periodNumber }
        } else emptyMap()
        val allocByPayment = allocations.groupBy { it.paymentId!! }

        return payments.map { payment ->
            val loan = payment.loanId?.let { loanMap[it] }
            val newItems = allocByPayment[payment.id]?.map { a ->
                PaymentAllocationItem(
                    repaymentScheduleId = a.repaymentScheduleId.toString(),
                    amount = a.amount?.toPlainString() ?: "0",
                    periodNumber = a.repaymentScheduleId?.let { scheduleMap[it] },
                )
            } ?: emptyList()
            // Legacy 1:1 payments synthesise a single allocation so the frontend has a uniform view.
            val items = if (newItems.isEmpty() && payment.repaymentScheduleId != null) {
                listOf(PaymentAllocationItem(
                    repaymentScheduleId = payment.repaymentScheduleId.toString(),
                    amount = payment.amount?.toPlainString() ?: "0",
                    periodNumber = scheduleMap[payment.repaymentScheduleId!!],
                ))
            } else newItems
            payment.toResponse(
                loanCode = loan?.loanCode,
                lenderName = loan?.lender?.let { "${it.firstName} ${it.surname}" },
                recordedByName = payment.recordedBy?.let { userMap[it] },
                periodNumber = payment.repaymentScheduleId?.let { scheduleMap[it] },
                allocations = items,
            )
        }
    }

    fun enrichPaymentResponse(payment: Payment): PaymentResponse {
        val loan = payment.loanId?.let { loanRepository.findById(it).orElse(null) }
        val lenderName = loan?.lender?.let { "${it.firstName} ${it.surname}" }
        val recorder = payment.recordedBy?.let { userRepository.findById(it).orElse(null) }
        val recorderName = recorder?.let { "${it.firstName} ${it.lastName}" }
        val schedule = payment.repaymentScheduleId?.let { repaymentScheduleRepository.findById(it).orElse(null) }
        val rawAllocations = paymentAllocationRepository.findByPaymentId(payment.id!!).map { a ->
            val period = a.repaymentScheduleId?.let { repaymentScheduleRepository.findById(it).orElse(null)?.periodNumber }
            PaymentAllocationItem(
                repaymentScheduleId = a.repaymentScheduleId.toString(),
                amount = a.amount?.toPlainString() ?: "0",
                periodNumber = period,
            )
        }
        val allocations = if (rawAllocations.isEmpty() && payment.repaymentScheduleId != null) {
            listOf(PaymentAllocationItem(
                repaymentScheduleId = payment.repaymentScheduleId.toString(),
                amount = payment.amount?.toPlainString() ?: "0",
                periodNumber = schedule?.periodNumber,
            ))
        } else rawAllocations
        return payment.toResponse(
            loanCode = loan?.loanCode,
            lenderName = lenderName,
            recordedByName = recorderName,
            periodNumber = schedule?.periodNumber,
            allocations = allocations,
        )
    }
}
