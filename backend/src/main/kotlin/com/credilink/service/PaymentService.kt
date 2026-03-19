package com.credilink.service

import com.credilink.dto.request.RecordPaymentRequest
import com.credilink.dto.response.FinanceDashboardResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment
import com.credilink.enums.*
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.repository.LoanRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.UserRepository
import org.springframework.core.io.Resource
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.multipart.MultipartFile
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneOffset
import java.util.UUID

@Service
class PaymentService(
    private val paymentRepository: PaymentRepository,
    private val loanRepository: LoanRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val taskRepository: TaskRepository,
    private val userRepository: UserRepository,
    private val fileStorageService: FileStorageService,
    private val notificationService: NotificationService,
    private val auditService: AuditService,
    private val taskStatusHistoryService: TaskStatusHistoryService
) {

    @Transactional(readOnly = true)
    fun getPayments(
        tenantId: UUID,
        status: PaymentStatus?,
        pageable: Pageable
    ): Pair<List<PaymentResponse>, PaginationInfo> {
        val page = if (status != null) {
            paymentRepository.findByTenantIdAndStatus(tenantId, status, pageable)
        } else {
            paymentRepository.findByTenantId(tenantId, pageable)
        }

        val responses = enrichPaymentResponses(page.content)
        val pagination = PaginationInfo(
            page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast
        )
        return Pair(responses, pagination)
    }

    @Transactional(readOnly = true)
    fun getPayment(id: UUID, tenantId: UUID): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")
        return enrichPaymentResponse(payment)
    }

    @Transactional(readOnly = true)
    fun getPaymentsByLoan(loanId: UUID): List<PaymentResponse> {
        return enrichPaymentResponses(paymentRepository.findByLoanId(loanId))
    }

    @Transactional
    fun recordPayment(tenantId: UUID, request: RecordPaymentRequest, recordedBy: UUID): PaymentResponse {
        val loan = loanRepository.findByIdAndTenantId(UUID.fromString(request.loanId), tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val scheduleId = UUID.fromString(request.repaymentScheduleId)

        val payment = Payment().apply {
            this.tenantId = tenantId
            repaymentScheduleId = scheduleId
            loanId = loan.id
            amount = request.amount
            currency = request.currency
            exchangeRate = request.exchangeRate
            paymentMethod = PaymentMethod.valueOf(request.paymentMethod)
            paymentReference = request.paymentReference
            paymentDate = LocalDate.parse(request.paymentDate)
            proofOfPaymentPath = request.proofOfPaymentPath
            status = PaymentStatus.APPROVED
            approvedBy = recordedBy
            approvedAt = Instant.now()
            this.recordedBy = recordedBy
        }
        val saved = paymentRepository.save(payment)

        // Update repayment schedule immediately since recording means payment was made
        updateRepaymentSchedule(scheduleId, saved.paymentDate!!)

        auditService.log(
            tenantId = tenantId,
            userId = recordedBy,
            action = AuditAction.CREATE,
            entityType = "Payment",
            entityId = saved.id,
            description = "Recorded payment of ${saved.amount} ${saved.currency} for loan ${loan.loanCode}"
        )

        return enrichPaymentResponse(saved)
    }

    @Transactional
    fun approvePayment(id: UUID, tenantId: UUID, approvedBy: UUID): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")

        if (payment.status != PaymentStatus.PENDING_APPROVAL) {
            throw IllegalStateException("Payment is not pending approval")
        }

        payment.status = PaymentStatus.APPROVED
        payment.approvedBy = approvedBy
        payment.approvedAt = Instant.now()
        val saved = paymentRepository.save(payment)

        // Update repayment schedule
        updateRepaymentSchedule(payment.repaymentScheduleId!!, payment.paymentDate!!)

        // Send notification to the user who recorded the payment
        val loan = loanRepository.findById(payment.loanId!!).orElse(null)
        if (loan != null) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = payment.recordedBy!!,
                type = NotificationType.PAYMENT_RECEIVED,
                title = "Payment Approved — ${loan.loanCode}",
                message = "Payment of ${payment.amount} ${payment.currency} for ${loan.loanCode} has been approved",
                referenceType = "LOAN",
                referenceId = loan.id
            )
        }

        auditService.log(
            tenantId = tenantId,
            userId = approvedBy,
            action = AuditAction.APPROVE,
            entityType = "Payment",
            entityId = saved.id,
            description = "Approved payment of ${saved.amount} ${saved.currency}"
        )

        return enrichPaymentResponse(saved)
    }

    @Transactional
    fun rejectPayment(id: UUID, tenantId: UUID, rejectedBy: UUID, reason: String): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")

        if (payment.status != PaymentStatus.PENDING_APPROVAL) {
            throw IllegalStateException("Payment is not pending approval")
        }

        payment.status = PaymentStatus.REJECTED
        payment.approvedBy = rejectedBy
        payment.approvedAt = Instant.now()
        payment.rejectionReason = reason
        val saved = paymentRepository.save(payment)

        // Notify the recorder
        val loan = loanRepository.findById(payment.loanId!!).orElse(null)
        if (loan != null) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = payment.recordedBy!!,
                type = NotificationType.SYSTEM_ALERT,
                title = "Payment Rejected — ${loan.loanCode}",
                message = "Payment of ${payment.amount} ${payment.currency} for ${loan.loanCode} was rejected: $reason",
                referenceType = "LOAN",
                referenceId = loan.id
            )
        }

        auditService.log(
            tenantId = tenantId,
            userId = rejectedBy,
            action = AuditAction.REJECT,
            entityType = "Payment",
            entityId = saved.id,
            description = "Rejected payment of ${saved.amount} ${saved.currency}: $reason"
        )

        return enrichPaymentResponse(saved)
    }

    @Transactional(readOnly = true)
    fun getFinanceDashboard(tenantId: UUID): FinanceDashboardResponse {
        val now = YearMonth.now()
        val monthStart = now.atDay(1).atStartOfDay().toInstant(ZoneOffset.UTC)

        val pendingApprovals = paymentRepository.countByTenantIdAndStatus(tenantId, PaymentStatus.PENDING_APPROVAL)
        val approvedThisMonth = paymentRepository.countByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.APPROVED, monthStart
        )
        val rejectedThisMonth = paymentRepository.countByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.REJECTED, monthStart
        )
        val totalCollected = paymentRepository.sumAmountByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.APPROVED, monthStart
        )

        // Calculate total outstanding from pending repayments
        val totalOutstanding = repaymentScheduleRepository.let { repo ->
            val pending = repo.countByTenantIdAndStatus(tenantId, RepaymentStatus.PENDING)
            val overdue = repo.countByTenantIdAndStatus(tenantId, RepaymentStatus.OVERDUE)
            BigDecimal(pending + overdue)
        }

        val recentPayments = enrichPaymentResponses(
            paymentRepository.findByTenantIdOrderByCreatedAtDesc(
                tenantId, PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "createdAt"))
            ).content
        )

        return FinanceDashboardResponse(
            pendingApprovals = pendingApprovals,
            approvedThisMonth = approvedThisMonth,
            rejectedThisMonth = rejectedThisMonth,
            totalCollectedThisMonth = totalCollected,
            totalOutstanding = totalOutstanding,
            recentPayments = recentPayments
        )
    }

    fun uploadProof(tenantId: UUID, file: MultipartFile): String {
        return fileStorageService.store(file, tenantId, "payment-proof")
    }

    fun downloadProof(paymentId: UUID, tenantId: UUID): Pair<Resource, String> {
        val payment = paymentRepository.findByIdAndTenantId(paymentId, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")
        val key = payment.proofOfPaymentPath
            ?: throw ResourceNotFoundException("No proof of payment uploaded")
        val resource = fileStorageService.loadAsResource(key)
        val fileName = resource.filename ?: "proof"
        return Pair(resource, fileName)
    }

    private fun updateRepaymentSchedule(scheduleId: UUID, paymentDate: LocalDate) {
        val schedule = repaymentScheduleRepository.findById(scheduleId)
        if (schedule.isPresent) {
            val repayment = schedule.get()
            val totalPaid = paymentRepository.findByRepaymentScheduleId(repayment.id!!)
                .filter { it.status == PaymentStatus.APPROVED }
                .sumOf { it.amount ?: BigDecimal.ZERO }

            repayment.actualAmountPaid = totalPaid
            repayment.paymentDate = paymentDate
            repayment.variance = (repayment.expectedAmount ?: BigDecimal.ZERO).subtract(totalPaid)

            val newStatus = when {
                totalPaid >= (repayment.expectedAmount ?: BigDecimal.ZERO) -> RepaymentStatus.PAID
                totalPaid > BigDecimal.ZERO -> RepaymentStatus.PARTIAL
                else -> repayment.status
            }
            repayment.status = newStatus

            repayment.outstandingBalance = (repayment.expectedAmount ?: BigDecimal.ZERO).subtract(totalPaid)
                .coerceAtLeast(BigDecimal.ZERO)

            repaymentScheduleRepository.save(repayment)

            // Auto-complete the repayment task when fully paid
            if (newStatus == RepaymentStatus.PAID) {
                val loan = repayment.loan
                if (loan != null && repayment.dueDate != null) {
                    val task = taskRepository.findByLoanIdAndDueDateAndCategory(
                        loan.id!!, repayment.dueDate!!, TaskCategory.REPAYMENT
                    )
                    if (task != null && task.status != TaskStatus.COMPLETED && task.status != TaskStatus.CANCELLED) {
                        val oldTaskStatus = task.status
                        task.status = TaskStatus.COMPLETED
                        task.completedAt = Instant.now()
                        task.completedBy = null // system-initiated
                        taskRepository.save(task)

                        taskStatusHistoryService.recordStatusChange(task, oldTaskStatus, TaskStatus.COMPLETED, null)

                        auditService.log(
                            tenantId = repayment.tenantId!!,
                            userId = loan.createdBy!!,
                            action = AuditAction.STATUS_CHANGE,
                            entityType = "Task",
                            entityId = task.id,
                            description = "Auto-completed repayment task '${task.title}' after full payment received"
                        )
                    }
                }
            }
        }
    }

    private fun enrichPaymentResponses(payments: List<Payment>): List<PaymentResponse> {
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

    private fun enrichPaymentResponse(payment: Payment): PaymentResponse {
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
