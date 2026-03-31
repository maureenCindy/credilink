package com.credilink.service

import com.credilink.dto.request.RecordPaymentRequest
import com.credilink.dto.response.FinanceDashboardResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment
import com.credilink.enums.*
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.LoanRepository
import com.credilink.repository.PaymentRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import org.slf4j.LoggerFactory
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
    private val fileStorageService: FileStorageService,
    private val notificationService: NotificationService,
    private val auditService: AuditService,
    private val taskStatusHistoryService: TaskStatusHistoryService,
    private val paymentEnrichmentService: PaymentEnrichmentService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getPayments(
        tenantId: UUID,
        status: PaymentStatus?,
        pageable: Pageable,
        portfolioId: UUID? = null
    ): Pair<List<PaymentResponse>, PaginationInfo> {
        val page = if (status != null) {
            paymentRepository.findByTenantIdAndStatus(tenantId, status, pageable)
        } else {
            paymentRepository.findByTenantId(tenantId, pageable)
        }

        // Filter by portfolio: payments are linked to loans which carry a portfolio_id
        val filtered = if (portfolioId != null) {
            val loanIds = loanRepository.findByTenantIdAndPortfolioId(tenantId, portfolioId, Pageable.unpaged()).content.mapNotNull { it.id }.toSet()
            page.content.filter { it.loanId in loanIds }
        } else {
            page.content
        }

        val responses = paymentEnrichmentService.enrichPaymentResponses(filtered)
        val pagination = PaginationInfo(
            page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast
        )
        return Pair(responses, pagination)
    }

    @Transactional(readOnly = true)
    fun getPayment(id: UUID, tenantId: UUID): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")
        return paymentEnrichmentService.enrichPaymentResponse(payment)
    }

    @Transactional(readOnly = true)
    fun getPaymentsByLoan(loanId: UUID): List<PaymentResponse> {
        return paymentEnrichmentService.enrichPaymentResponses(paymentRepository.findByLoanId(loanId))
    }

    @Transactional
    fun recordPayment(tenantId: UUID, request: RecordPaymentRequest, recordedBy: UUID): PaymentResponse {
        val loan = loanRepository.findByIdAndTenantId(UUID.fromString(request.loanId), tenantId)
            ?: throw ResourceNotFoundException("Loan not found")

        val scheduleId = request.repaymentScheduleId?.let { UUID.fromString(it) }

        val payment = Payment().apply {
            this.tenantId = tenantId
            this.portfolioId = loan.portfolio?.id
            this.repaymentScheduleId = scheduleId
            this.loanId = loan.id
            amount = request.amount
            currency = request.currency
            exchangeRate = request.exchangeRate
            paymentMethod = PaymentMethod.valueOf(request.paymentMethod)
            paymentReference = request.paymentReference
            paymentDate = LocalDate.parse(request.paymentDate)
            proofOfPaymentPath = request.proofOfPaymentPath
            status = PaymentStatus.PENDING_VERIFICATION
            this.recordedBy = recordedBy
        }
        val saved = paymentRepository.save(payment)

        log.info("Payment recorded (pending verification): id={}, amount={} {}, loan={}, recordedBy={}, tenant={}",
            saved.id, saved.amount, saved.currency, loan.loanCode, recordedBy, tenantId)

        auditService.log(
            tenantId = tenantId,
            userId = recordedBy,
            action = AuditAction.CREATE,
            entityType = "Payment",
            entityId = saved.id,
            description = "Recorded payment of ${saved.amount} ${saved.currency} for loan ${loan.loanCode}"
        )

        return paymentEnrichmentService.enrichPaymentResponse(saved)
    }

    @Transactional
    fun approvePayment(id: UUID, tenantId: UUID, approvedBy: UUID): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")

        if (payment.status != PaymentStatus.PENDING_VERIFICATION) {
            throw IllegalStateException("Payment is not pending approval")
        }

        payment.status = PaymentStatus.VERIFIED
        payment.approvedBy = approvedBy
        payment.approvedAt = Instant.now()
        val saved = paymentRepository.save(payment)

        log.info("Payment approved: id={}, amount={} {}, approvedBy={}, tenant={}",
            saved.id, saved.amount, saved.currency, approvedBy, tenantId)

        // Update repayment schedule
        updateRepaymentSchedule(
            payment.repaymentScheduleId ?: throw IllegalStateException("Payment repaymentScheduleId must not be null"),
            payment.paymentDate ?: throw IllegalStateException("Payment date must not be null")
        )

        // Send notification to the user who recorded the payment
        val loan = payment.loanId?.let { loanRepository.findById(it).orElse(null) }
        val recorder = payment.recordedBy
        if (loan != null && recorder != null) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = recorder,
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

        // Auto-complete the linked repayment task
        autoCompleteRepaymentTask(saved.loanId, saved.repaymentScheduleId, tenantId, approvedBy)

        return paymentEnrichmentService.enrichPaymentResponse(saved)
    }

    @Transactional
    fun rejectPayment(id: UUID, tenantId: UUID, rejectedBy: UUID, reason: String): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(id, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")

        if (payment.status != PaymentStatus.PENDING_VERIFICATION) {
            throw IllegalStateException("Payment is not pending approval")
        }

        payment.status = PaymentStatus.DISPUTED
        payment.approvedBy = rejectedBy
        payment.approvedAt = Instant.now()
        payment.rejectionReason = reason
        val saved = paymentRepository.save(payment)

        log.info("Payment rejected: id={}, amount={} {}, rejectedBy={}, reason='{}', tenant={}",
            saved.id, saved.amount, saved.currency, rejectedBy, reason, tenantId)

        // Notify the recorder
        val loan = payment.loanId?.let { loanRepository.findById(it).orElse(null) }
        val recorder = payment.recordedBy
        if (loan != null && recorder != null) {
            notificationService.sendInApp(
                tenantId = tenantId,
                userId = recorder,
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

        // Auto-reopen the linked repayment task
        autoReopenRepaymentTask(saved.loanId, saved.repaymentScheduleId, tenantId, rejectedBy, reason)

        return paymentEnrichmentService.enrichPaymentResponse(saved)
    }

    /** Auto-complete the repayment task when cumulative verified payments >= expected amount */
    private fun autoCompleteRepaymentTask(loanId: UUID?, scheduleId: UUID?, tenantId: UUID, userId: UUID) {
        if (loanId == null) return

        // If payment is linked to a specific schedule entry, check that entry
        if (scheduleId != null) {
            val schedule = repaymentScheduleRepository.findById(scheduleId).orElse(null) ?: return
            val expectedAmount = schedule.expectedAmount ?: return
            val dueDate = schedule.dueDate ?: return

            // Sum all verified payments for this schedule entry
            val verifiedPayments = paymentRepository.findByLoanId(loanId)
                .filter { it.repaymentScheduleId == scheduleId && it.status == PaymentStatus.VERIFIED }
            val totalPaid = verifiedPayments.sumOf { it.amount ?: BigDecimal.ZERO }

            if (totalPaid >= expectedAmount) {
                val task = taskRepository.findByLoanIdAndDueDateAndCategory(loanId, dueDate, TaskCategory.REPAYMENT) ?: return
                if (task.status == TaskStatus.COMPLETED) return

                val oldStatus = task.status
                task.status = TaskStatus.COMPLETED
                task.completedAt = Instant.now()
                task.completedBy = userId
                taskRepository.save(task)
                taskStatusHistoryService.recordStatusChange(task, oldStatus, TaskStatus.COMPLETED, userId)
                log.info("Auto-completed repayment task {} — cumulative verified payments ({}) >= expected ({})", task.id, totalPaid, expectedAmount)
            }
        }
    }

    /** Auto-reopen the repayment task when payment is rejected */
    private fun autoReopenRepaymentTask(loanId: UUID?, scheduleId: UUID?, tenantId: UUID, userId: UUID, reason: String) {
        if (loanId == null || scheduleId == null) return
        val schedule = repaymentScheduleRepository.findById(scheduleId).orElse(null) ?: return
        val dueDate = schedule.dueDate ?: return

        val task = taskRepository.findByLoanIdAndDueDateAndCategory(loanId, dueDate, TaskCategory.REPAYMENT) ?: return
        if (task.status == TaskStatus.OPEN || task.status == TaskStatus.PENDING) return

        val oldStatus = task.status
        task.status = TaskStatus.OPEN
        task.completedAt = null
        task.completedBy = null
        taskRepository.save(task)
        taskStatusHistoryService.recordStatusChange(task, oldStatus, TaskStatus.OPEN, userId)
        log.info("Auto-reopened repayment task {} after payment rejection: {}", task.id, reason)
    }

    @Transactional(readOnly = true)
    fun getFinanceDashboard(tenantId: UUID): FinanceDashboardResponse {
        val now = YearMonth.now()
        val monthStart = now.atDay(1).atStartOfDay().toInstant(ZoneOffset.UTC)

        val pendingApprovals = paymentRepository.countByTenantIdAndStatus(tenantId, PaymentStatus.PENDING_VERIFICATION)
        val approvedThisMonth = paymentRepository.countByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.VERIFIED, monthStart
        )
        val rejectedThisMonth = paymentRepository.countByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.DISPUTED, monthStart
        )
        val totalCollected = paymentRepository.sumAmountByTenantIdAndStatusAndApprovedAtAfter(
            tenantId, PaymentStatus.VERIFIED, monthStart
        )

        // Calculate total outstanding from pending repayments
        val totalOutstanding = repaymentScheduleRepository.let { repo ->
            val pending = repo.countByTenantIdAndStatus(tenantId, RepaymentStatus.PENDING)
            val overdue = repo.countByTenantIdAndStatus(tenantId, RepaymentStatus.OVERDUE)
            BigDecimal(pending + overdue)
        }

        val recentPayments = paymentEnrichmentService.enrichPaymentResponses(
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
                .filter { it.status == PaymentStatus.VERIFIED }
                .sumOf { it.amount ?: BigDecimal.ZERO }

            val newStatus = when {
                totalPaid >= (repayment.expectedAmount ?: BigDecimal.ZERO) -> RepaymentStatus.PAID
                totalPaid > BigDecimal.ZERO -> RepaymentStatus.PARTIAL
                else -> repayment.status
            }
            repayment.status = newStatus

            repaymentScheduleRepository.save(repayment)

            // Auto-complete the repayment task when fully paid
            if (newStatus == RepaymentStatus.PAID) {
                val loan = repayment.loan
                val loanId = loan?.id
                val dueDate = repayment.dueDate
                if (loan != null && loanId != null && dueDate != null) {
                    val task = taskRepository.findByLoanIdAndDueDateAndCategory(
                        loanId, dueDate, TaskCategory.REPAYMENT
                    )
                    if (task != null && task.status != TaskStatus.COMPLETED && task.status != TaskStatus.CANCELLED) {
                        val oldTaskStatus = task.status
                        task.status = TaskStatus.COMPLETED
                        task.completedAt = Instant.now()
                        task.completedBy = null // system-initiated
                        taskRepository.save(task)

                        taskStatusHistoryService.recordStatusChange(task, oldTaskStatus, TaskStatus.COMPLETED, null)

                        auditService.log(
                            tenantId = loan.tenantId ?: throw IllegalStateException("Loan tenantId must not be null"),
                            userId = loan.createdBy ?: throw IllegalStateException("Loan createdBy must not be null"),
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

}
