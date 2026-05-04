package com.credilink.service

import com.credilink.dto.request.RecordRepaymentRequest
import com.credilink.dto.response.FinanceDashboardResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.dto.response.PaymentResponse
import com.credilink.entity.Payment
import com.credilink.entity.PaymentAllocation
import com.credilink.enums.*
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.LoanRepository
import com.credilink.repository.PaymentAllocationRepository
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
    private val paymentEnrichmentService: PaymentEnrichmentService,
    private val paymentAllocationRepository: PaymentAllocationRepository,
    private val notificationEventPublisher: NotificationEventPublisher,
    private val loanService: LoanService,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getPayments(
        tenantId: UUID,
        status: PaymentStatus?,
        pageable: Pageable,
        portfolioId: UUID? = null,
        search: String? = null,
        method: PaymentMethod? = null,
        loanId: UUID? = null,
        dateFrom: LocalDate? = null,
        dateTo: LocalDate? = null,
    ): Pair<List<PaymentResponse>, PaginationInfo> {
        // Pass "" rather than null — see PaymentRepository.filterPayments for the bytea-inference reason.
        val q = search?.trim().orEmpty()
        val page = paymentRepository.filterPayments(
            tenantId = tenantId,
            status = status,
            method = method,
            loanId = loanId,
            dateFrom = dateFrom,
            dateTo = dateTo,
            search = q,
            pageable = pageable,
        )

        // Filter by portfolio: payments are linked to loans which carry a portfolio_id.
        // Done in-memory because portfolio-scope is rare and the page is already capped.
        val filtered = if (portfolioId != null) {
            val loanIds = loanRepository.findByTenantIdAndPortfolioId(tenantId, portfolioId, Pageable.unpaged())
                .content.mapNotNull { it.id }.toSet()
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
    fun getPaymentsByLoan(loanId: UUID, tenantId: UUID): List<PaymentResponse> {
        // Tenant gate: confirm the loan belongs to the caller's tenant before returning its
        // payment history. Without this, a UUID-iteration attack could read any tenant's
        // payment ledger via /api/v1/payments/loan/{loanId}.
        loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        return paymentEnrichmentService.enrichPaymentResponses(paymentRepository.findByLoanId(loanId))
    }

    /**
     * Borrower-side: record a repayment they made to a lender.
     * - Creates a single Payment row (auto-VERIFIED — borrower self-attests with proof).
     * - Allocates the payment across one or more installments via payment_allocations.
     * - Validates: sum(allocations) ≤ payment.amount, and each allocation ≤ remaining due on its entry.
     * - Updates schedule entries to PARTIAL or PAID based on cumulative allocations.
     */
    @Transactional
    fun recordRepayment(loanId: UUID, tenantId: UUID, request: com.credilink.dto.request.RecordRepaymentRequest, recordedBy: UUID): PaymentResponse {
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        // State guard: repayments target a live schedule. Draft loans have no schedule;
        // closed loans are immutable from the ledger's perspective.
        if (loan.status != com.credilink.enums.LoanStatus.ACTIVE) {
            throw BadRequestException("Repayments can only be recorded on ACTIVE loans (loan is ${loan.status})")
        }

        if (request.allocations.isEmpty()) throw BadRequestException("At least one allocation is required")

        // Validate total ≤ payment amount
        val totalAllocated = request.allocations.fold(BigDecimal.ZERO) { acc, a -> acc.add(a.amount) }
        if (totalAllocated > request.amount) {
            throw BadRequestException("Total allocated (${totalAllocated}) exceeds payment amount (${request.amount})")
        }
        if (totalAllocated < request.amount) {
            throw BadRequestException("All of payment amount must be allocated; ${request.amount.subtract(totalAllocated)} unallocated")
        }

        // Validate each allocation ≤ remaining due on its installment.
        // Remaining = expected − cumulative VERIFIED payments (legacy 1:1) − cumulative allocations (new model).
        val scheduleEntries = request.allocations.map { item ->
            val scheduleId = UUID.fromString(item.repaymentScheduleId)
            val entry = repaymentScheduleRepository.findById(scheduleId).orElseThrow {
                ResourceNotFoundException("Repayment schedule entry not found: $scheduleId")
            }
            if (entry.loan?.id != loan.id) {
                throw BadRequestException("Schedule entry $scheduleId does not belong to this loan")
            }
            val expected = entry.expectedAmount ?: BigDecimal.ZERO
            val alreadyPaid = computePaidForEntry(entry.id!!)
            val remaining = expected.subtract(alreadyPaid)
            if (remaining <= BigDecimal.ZERO) {
                throw BadRequestException("Schedule entry ${entry.periodNumber} is already paid in full")
            }
            if (item.amount > remaining) {
                throw BadRequestException("Allocation of ${item.amount} for period ${entry.periodNumber} exceeds remaining due of $remaining")
            }
            entry to item.amount
        }

        // Create the Payment (auto-VERIFIED for borrower self-records)
        val payment = Payment().apply {
            this.tenantId = tenantId
            this.portfolioId = loan.portfolio?.id
            this.loanId = loan.id
            this.repaymentScheduleId = null  // multi-allocation — see payment_allocations
            amount = request.amount
            currency = request.currency
            exchangeRate = request.exchangeRate
            paymentMethod = PaymentMethod.valueOf(request.paymentMethod)
            paymentReference = request.paymentReference
            paymentDate = LocalDate.parse(request.paymentDate)
            proofOfPaymentPath = request.proofOfPaymentPath
            status = PaymentStatus.RECORDED
            this.recordedBy = recordedBy
        }
        val savedPayment = paymentRepository.save(payment)

        // Save allocations, then recompute each affected entry's status from current totals.
        scheduleEntries.forEach { (entry, amount) ->
            val allocation = PaymentAllocation().apply {
                this.tenantId = tenantId
                this.paymentId = savedPayment.id
                this.repaymentScheduleId = entry.id
                this.amount = amount
            }
            paymentAllocationRepository.save(allocation)
        }
        paymentAllocationRepository.flush()
        scheduleEntries.forEach { (entry, _) -> recomputeEntryStatus(entry.id!!, recordedBy) }

        auditService.log(
            tenantId = tenantId, userId = recordedBy, action = AuditAction.CREATE,
            entityType = "Payment", entityId = savedPayment.id,
            description = "Recorded repayment of ${savedPayment.amount} ${savedPayment.currency} for loan ${loan.loanCode} (${request.allocations.size} installment${if (request.allocations.size == 1) "" else "s"})"
        )

        log.info("Repayment recorded: paymentId={}, amount={} {}, allocations={}, loan={}, by={}",
            savedPayment.id, savedPayment.amount, savedPayment.currency, request.allocations.size, loan.loanCode, recordedBy)

        return paymentEnrichmentService.enrichPaymentResponse(savedPayment)
    }

    /**
     * Cumulative paid amount applied to a schedule entry.
     * Sums legacy 1:1 payments (where payment.repaymentScheduleId == entryId) + new allocations.
     */
    private fun computePaidForEntry(entryId: UUID): BigDecimal {
        val legacy = paymentRepository.findByRepaymentScheduleId(entryId)
            .filter { it.status == PaymentStatus.RECORDED || it.status == PaymentStatus.VERIFIED }
            .fold(BigDecimal.ZERO) { acc, p -> acc.add(p.amount ?: BigDecimal.ZERO) }
        val allocations = paymentAllocationRepository.findByRepaymentScheduleId(entryId)
            .fold(BigDecimal.ZERO) { acc, a -> acc.add(a.amount ?: BigDecimal.ZERO) }
        return legacy.add(allocations)
    }

    /** Recompute and persist a schedule entry's status based on current paid totals. */
    private fun recomputeEntryStatus(entryId: UUID, actingUserId: UUID? = null) {
        val entry = repaymentScheduleRepository.findById(entryId).orElse(null) ?: return
        val expected = entry.expectedAmount ?: BigDecimal.ZERO
        val paid = computePaidForEntry(entryId)
        val oldStatus = entry.status
        entry.status = when {
            paid >= expected && expected > BigDecimal.ZERO -> RepaymentStatus.PAID
            paid > BigDecimal.ZERO -> RepaymentStatus.PARTIAL
            else -> RepaymentStatus.PENDING
        }
        repaymentScheduleRepository.save(entry)

        // Auto-sync the linked repayment task: closes when entry transitions into PAID,
        // reopens if entry leaves PAID (e.g. payment deleted/edited down).
        syncLinkedRepaymentTask(entry, oldStatus, entry.status, actingUserId)
        if (entry.status == RepaymentStatus.PAID && oldStatus != RepaymentStatus.PAID) {
            publishRepaymentCompleted(entry)
            // Check if this was the LAST unpaid row — if so, the loan is fully settled and
            // should auto-close. Saves the user from having to remember a separate Close action.
            entry.loan?.id?.let { maybeAutoCloseLoan(it, actingUserId) }
        }
    }

    /**
     * Auto-close a loan when every schedule row is PAID or WAIVED. Reason chosen by maturity:
     * settling before maturityDate is EARLY_SETTLEMENT (typical for refinance / pay-off-fast),
     * settling at or after maturity is FULLY_REPAID. Refinance linkage isn't set here — a user
     * who's actually refinancing should use the explicit Close UI to record the link to the new
     * loan; the auto-close path is for borrowers paying down without a linked replacement.
     */
    private fun maybeAutoCloseLoan(loanId: UUID, actingUserId: UUID?) {
        val loan = loanRepository.findById(loanId).orElse(null) ?: return
        if (loan.status != com.credilink.enums.LoanStatus.ACTIVE) return

        val schedules = repaymentScheduleRepository.findByLoanIdOrderByPeriodNumber(loanId)
        if (schedules.isEmpty()) return
        val allSettled = schedules.all {
            it.status == RepaymentStatus.PAID || it.status == RepaymentStatus.WAIVED
        }
        if (!allSettled) return

        val tenantId = loan.tenantId ?: return
        val today = LocalDate.now()
        val reason = if (loan.maturityDate != null && today.isBefore(loan.maturityDate)) {
            com.credilink.enums.ClosureReason.EARLY_SETTLEMENT
        } else {
            com.credilink.enums.ClosureReason.FULLY_REPAID
        }
        // actingUserId can be null in some recompute paths; fall back to the loan's creator
        // so the audit log has a sensible attribution.
        val closer = actingUserId ?: loan.createdBy ?: return

        try {
            loanService.closeLoan(
                id = loanId,
                tenantId = tenantId,
                userId = closer,
                reason = reason,
                note = "Auto-closed: all repayments settled",
            )
        } catch (e: Exception) {
            log.warn("Auto-close failed for loan {}: {}", loan.loanCode, e.message)
        }
    }

    /**
     * Mirror the schedule entry's PAID/non-PAID transition onto the matching repayment task.
     * Lookup is by loan + dueDate + REPAYMENT category — the same join the frontend uses.
     */
    private fun syncLinkedRepaymentTask(
        entry: com.credilink.entity.RepaymentSchedule,
        oldStatus: com.credilink.enums.RepaymentStatus?,
        newStatus: com.credilink.enums.RepaymentStatus?,
        actingUserId: UUID?,
    ) {
        val loanId = entry.loan?.id ?: return
        val dueDate = entry.dueDate ?: return
        val task = taskRepository.findByLoanIdAndDueDateAndCategory(
            loanId, dueDate, com.credilink.enums.TaskCategory.REPAYMENT,
        ) ?: return

        val transitionedToPaid = newStatus == com.credilink.enums.RepaymentStatus.PAID && oldStatus != com.credilink.enums.RepaymentStatus.PAID
        val transitionedFromPaid = oldStatus == com.credilink.enums.RepaymentStatus.PAID && newStatus != com.credilink.enums.RepaymentStatus.PAID

        if (transitionedToPaid && task.status != com.credilink.enums.TaskStatus.COMPLETED && task.status != com.credilink.enums.TaskStatus.CANCELLED) {
            val from = task.status
            task.status = com.credilink.enums.TaskStatus.COMPLETED
            task.completedAt = java.time.Instant.now()
            task.completedBy = actingUserId
            task.closureReason = com.credilink.enums.TaskClosureReason.REPAYMENT_RECORDED
            taskRepository.save(task)
            if (actingUserId != null) {
                taskStatusHistoryService.recordStatusChange(task, from, com.credilink.enums.TaskStatus.COMPLETED, actingUserId)
            }
        } else if (transitionedFromPaid && task.status == com.credilink.enums.TaskStatus.COMPLETED && task.closureReason == com.credilink.enums.TaskClosureReason.REPAYMENT_RECORDED) {
            val from = task.status
            task.status = com.credilink.enums.TaskStatus.IN_PROGRESS
            task.completedAt = null
            task.completedBy = null
            task.closureReason = null
            taskRepository.save(task)
            if (actingUserId != null) {
                taskStatusHistoryService.recordStatusChange(task, from, com.credilink.enums.TaskStatus.IN_PROGRESS, actingUserId)
            }
        }
    }

    /**
     * Edit an existing repayment — replaces the payment fields and reallocates from scratch.
     * Validates with the same rules as recordRepayment, but treats the payment's existing
     * allocations as already paid (so the user can keep or shift them).
     */
    @Transactional
    fun editRepayment(paymentId: UUID, tenantId: UUID, request: com.credilink.dto.request.RecordRepaymentRequest, editedBy: UUID): PaymentResponse {
        val payment = paymentRepository.findByIdAndTenantId(paymentId, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")
        val loanId = payment.loanId ?: throw BadRequestException("Payment is not linked to a loan")
        val loan = loanRepository.findByIdAndTenantId(loanId, tenantId)
            ?: throw ResourceNotFoundException("Loan not found")
        // State guard: editing a payment after the loan closes would silently mutate a
        // settled ledger. Block it — a correction on a closed loan should go through the
        // re-open flow first.
        if (loan.status != com.credilink.enums.LoanStatus.ACTIVE) {
            throw BadRequestException("Payments can only be edited while the loan is ACTIVE (loan is ${loan.status})")
        }

        if (request.allocations.isEmpty()) throw BadRequestException("At least one allocation is required")

        val totalAllocated = request.allocations.fold(BigDecimal.ZERO) { acc, a -> acc.add(a.amount) }
        if (totalAllocated > request.amount) throw BadRequestException("Total allocated ($totalAllocated) exceeds payment amount (${request.amount})")
        if (totalAllocated < request.amount) throw BadRequestException("All of payment amount must be allocated; ${request.amount.subtract(totalAllocated)} unallocated")

        // Snapshot affected entries (old allocations + new allocations)
        val oldAllocations = paymentAllocationRepository.findByPaymentId(paymentId)
        val oldEntryIds = oldAllocations.mapNotNull { it.repaymentScheduleId }.toSet()
        val newEntryIds = request.allocations.map { UUID.fromString(it.repaymentScheduleId) }.toSet()
        val affectedEntryIds = oldEntryIds + newEntryIds

        // Delete old allocations first (so when we validate "remaining due" they don't double-count this payment)
        paymentAllocationRepository.deleteByPaymentId(paymentId)
        paymentAllocationRepository.flush()

        // Validate each new allocation ≤ remaining due (now excludes this payment's old allocations)
        request.allocations.forEach { item ->
            val scheduleId = UUID.fromString(item.repaymentScheduleId)
            val entry = repaymentScheduleRepository.findById(scheduleId).orElseThrow {
                ResourceNotFoundException("Repayment schedule entry not found: $scheduleId")
            }
            if (entry.loan?.id != loan.id) throw BadRequestException("Schedule entry $scheduleId does not belong to this loan")
            val expected = entry.expectedAmount ?: BigDecimal.ZERO
            val alreadyPaid = computePaidForEntry(scheduleId)
            val remaining = expected.subtract(alreadyPaid)
            if (item.amount > remaining) {
                throw BadRequestException("Allocation of ${item.amount} for period ${entry.periodNumber} exceeds remaining due of $remaining")
            }
        }

        // Update payment fields
        payment.amount = request.amount
        payment.currency = request.currency
        payment.exchangeRate = request.exchangeRate
        payment.paymentMethod = PaymentMethod.valueOf(request.paymentMethod)
        payment.paymentReference = request.paymentReference
        payment.paymentDate = LocalDate.parse(request.paymentDate)
        payment.proofOfPaymentPath = request.proofOfPaymentPath
        val savedPayment = paymentRepository.save(payment)

        // Save new allocations
        request.allocations.forEach { item ->
            val allocation = PaymentAllocation().apply {
                this.tenantId = tenantId
                this.paymentId = savedPayment.id
                this.repaymentScheduleId = UUID.fromString(item.repaymentScheduleId)
                this.amount = item.amount
            }
            paymentAllocationRepository.save(allocation)
        }

        // Recompute status for every entry that was affected (gained or lost allocations)
        affectedEntryIds.forEach { recomputeEntryStatus(it, editedBy) }

        auditService.log(
            tenantId = tenantId, userId = editedBy, action = AuditAction.UPDATE,
            entityType = "Payment", entityId = savedPayment.id,
            description = "Edited repayment of ${savedPayment.amount} ${savedPayment.currency} for loan ${loan.loanCode}"
        )

        return paymentEnrichmentService.enrichPaymentResponse(savedPayment)
    }

    /**
     * Delete a payment — removes its allocations and recomputes the affected schedule entries.
     */
    @Transactional
    fun deleteRepayment(paymentId: UUID, tenantId: UUID, deletedBy: UUID) {
        val payment = paymentRepository.findByIdAndTenantId(paymentId, tenantId)
            ?: throw ResourceNotFoundException("Payment not found")
        val loanId = payment.loanId
        val loan = loanId?.let { loanRepository.findByIdAndTenantId(it, tenantId) }
        // State guard: deleting a payment after the loan closes would silently rewrite a
        // settled ledger and could re-open allocations on schedule entries the closure
        // depended on. Block it; a correction on a closed loan must go through re-open first.
        if (loan != null && loan.status != com.credilink.enums.LoanStatus.ACTIVE) {
            throw BadRequestException("Payments can only be deleted while the loan is ACTIVE (loan is ${loan.status})")
        }

        // Find affected entries
        val allocations = paymentAllocationRepository.findByPaymentId(paymentId)
        val affectedFromAllocations = allocations.mapNotNull { it.repaymentScheduleId }.toSet()
        val affectedFromLegacy = payment.repaymentScheduleId?.let { setOf(it) } ?: emptySet()
        val affectedEntryIds = affectedFromAllocations + affectedFromLegacy

        // Cascade delete allocations + payment
        paymentAllocationRepository.deleteByPaymentId(paymentId)
        paymentAllocationRepository.flush()
        paymentRepository.delete(payment)
        paymentRepository.flush()

        // Recompute each affected entry
        affectedEntryIds.forEach { recomputeEntryStatus(it, deletedBy) }

        auditService.log(
            tenantId = tenantId, userId = deletedBy, action = AuditAction.DELETE,
            entityType = "Payment", entityId = paymentId,
            description = "Deleted repayment of ${payment.amount} ${payment.currency}${loan?.let { " for loan ${it.loanCode}" } ?: ""}"
        )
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
        com.credilink.util.assertFileWithinSizeLimit(file)
        return fileStorageService.store(file, tenantId, "payment-proof")
    }

    /**
     * Drop a proof file that was uploaded but never saved to a Payment row — e.g. the user
     * uploaded, then changed their mind and clicked "Remove" before submitting. Without this
     * path the file lingers in object storage forever.
     *
     * Three guards in order:
     *   1. The path must be under the caller's tenant prefix (cross-tenant deletion would
     *      otherwise be possible by guessing keys).
     *   2. The path must be in the `payment-proof/` subdirectory (don't let this endpoint
     *      delete arbitrary files like agreements or task attachments).
     *   3. The path must NOT be referenced by any saved Payment for this tenant (refusing
     *      to delete in-use proof — that would corrupt the audit trail).
     */
    fun deleteOrphanProof(tenantId: UUID, path: String) {
        val expectedPrefix = "$tenantId/payment-proof/"
        if (!path.startsWith(expectedPrefix)) {
            throw BadRequestException("Invalid proof path")
        }
        val attachedCount = paymentRepository.countByTenantIdAndProofOfPaymentPath(tenantId, path)
        if (attachedCount > 0) {
            throw BadRequestException("Proof is attached to a recorded payment and can't be removed here")
        }
        fileStorageService.delete(path)
        log.info("Orphan proof deleted: path={}, tenant={}", path, tenantId)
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
                .filter { it.status == PaymentStatus.RECORDED || it.status == PaymentStatus.VERIFIED }
                .sumOf { it.amount ?: BigDecimal.ZERO }

            val oldStatus = repayment.status
            val newStatus = when {
                totalPaid >= (repayment.expectedAmount ?: BigDecimal.ZERO) -> RepaymentStatus.PAID
                totalPaid > BigDecimal.ZERO -> RepaymentStatus.PARTIAL
                else -> repayment.status
            }
            repayment.status = newStatus

            repaymentScheduleRepository.save(repayment)
            if (newStatus == RepaymentStatus.PAID && oldStatus != RepaymentStatus.PAID) {
                publishRepaymentCompleted(repayment)
            }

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

    private fun publishRepaymentCompleted(repayment: com.credilink.entity.RepaymentSchedule) {
        val loan = repayment.loan ?: return
        val tenantId = loan.tenantId ?: return
        val loanId = loan.id ?: return
        val amount = repayment.expectedAmount ?: BigDecimal.ZERO
        notificationEventPublisher.publish(
            tenantId = tenantId,
            portfolioId = loan.portfolio?.id,
            eventType = NotificationEventType.REPAYMENT_COMPLETED,
            title = "Repayment completed: ${loan.loanCode}",
            message = "Period ${repayment.periodNumber} repayment of $amount ${loan.currency ?: ""} has been completed.",
            referenceType = "Loan",
            referenceId = loanId,
            loanCreatedBy = loan.createdBy,
            loanAssignedTo = loan.assignedTo,
        )
    }

}
