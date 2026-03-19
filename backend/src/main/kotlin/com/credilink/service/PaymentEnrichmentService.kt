package com.credilink.service

import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment
import com.credilink.mapper.toResponse
import com.credilink.repository.LoanRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.UserRepository
import org.springframework.stereotype.Service

@Service
class PaymentEnrichmentService(
    private val loanRepository: LoanRepository,
    private val userRepository: UserRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository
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

        // Batch-fetch repayment schedules
        val scheduleIds = payments.mapNotNull { it.repaymentScheduleId }.distinct()
        val scheduleMap = if (scheduleIds.isNotEmpty()) {
            repaymentScheduleRepository.findAllById(scheduleIds).associate { it.id!! to it.periodNumber }
        } else emptyMap()

        return payments.map { payment ->
            val loan = payment.loanId?.let { loanMap[it] }
            payment.toResponse(
                loanCode = loan?.loanCode,
                investorName = loan?.investor?.let { "${it.firstName} ${it.surname}" },
                recordedByName = payment.recordedBy?.let { userMap[it] },
                periodNumber = payment.repaymentScheduleId?.let { scheduleMap[it] }
            )
        }
    }

    fun enrichPaymentResponse(payment: Payment): PaymentResponse {
        val loan = payment.loanId?.let { loanRepository.findById(it).orElse(null) }
        val investorName = loan?.investor?.let { "${it.firstName} ${it.surname}" }
        val recorder = payment.recordedBy?.let { userRepository.findById(it).orElse(null) }
        val recorderName = recorder?.let { "${it.firstName} ${it.lastName}" }
        val schedule = payment.repaymentScheduleId?.let { repaymentScheduleRepository.findById(it).orElse(null) }
        return payment.toResponse(
            loanCode = loan?.loanCode,
            investorName = investorName,
            recordedByName = recorderName,
            periodNumber = schedule?.periodNumber
        )
    }
}
