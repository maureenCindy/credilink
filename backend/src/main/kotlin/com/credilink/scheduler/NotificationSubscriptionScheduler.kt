package com.credilink.scheduler

import com.credilink.entity.NotificationSubscription
import com.credilink.enums.LoanStatus
import com.credilink.enums.NotificationEventType
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskStatus
import com.credilink.repository.LoanRepository
import com.credilink.repository.NotificationSubscriptionRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.service.NotificationEventPublisher
import com.credilink.service.NotificationSubscriptionConditions
import com.fasterxml.jackson.databind.ObjectMapper
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.util.UUID

@Component
class NotificationSubscriptionScheduler(
    private val subscriptionRepository: NotificationSubscriptionRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val loanRepository: LoanRepository,
    private val taskRepository: TaskRepository,
    private val notificationEventPublisher: NotificationEventPublisher,
    private val objectMapper: ObjectMapper
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Scheduled(cron = "0 15 8 * * *")
    @SchedulerLock(name = "processNotificationSubscriptions", lockAtMostFor = "15m", lockAtLeastFor = "1m")
    @Transactional(readOnly = true)
    fun processReminderSubscriptions() {
        // "today" is now resolved per-group (per-portfolio) inside each handler so each portfolio's
        // reminders fire on its own local calendar day rather than the server's UTC day.
        var sent = 0

        sent += processRepaymentDueSoon()
        sent += processRepaymentMissed()
        sent += processLoanOverdue()
        sent += processLoanMaturingSoon()
        sent += processTaskDueSoon()
        sent += processTaskOverdue()

        if (sent > 0) log.info("Subscription reminders dispatched: {}", sent)
    }

    private fun processRepaymentDueSoon(): Int {
        return forEachOffset(NotificationEventType.REPAYMENT_DUE_SOON) { group ->
            val targetDate = group.today().plusDays(group.offsetDays.toLong())
            repaymentScheduleRepository.findByDueDateAndStatus(targetDate, RepaymentStatus.PENDING)
                .filter { it.loan?.tenantId == group.tenantId && it.loan?.portfolio?.id == group.portfolioId }
                .sumOf { repayment ->
                    val loan = repayment.loan ?: return@sumOf 0
                    notificationEventPublisher.publish(
                        tenantId = group.tenantId,
                        portfolioId = group.portfolioId,
                        eventType = NotificationEventType.REPAYMENT_DUE_SOON,
                        title = "Repayment due soon: ${loan.loanCode}",
                        message = "Period ${repayment.periodNumber} repayment is due on ${repayment.dueDate}.",
                        referenceType = "Loan",
                        referenceId = loan.id,
                        offsetDays = group.offsetDays,
                        loanCreatedBy = loan.createdBy,
                        loanAssignedTo = loan.assignedTo,
                    )
                }
        }
    }

    private fun processRepaymentMissed(): Int {
        return forEachOffset(NotificationEventType.REPAYMENT_MISSED) { group ->
            val targetDate = group.today().minusDays(group.offsetDays.toLong())
            listOf(RepaymentStatus.PENDING, RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
                .flatMap { status -> repaymentScheduleRepository.findByDueDateAndStatus(targetDate, status) }
                .filter { it.loan?.tenantId == group.tenantId && it.loan?.portfolio?.id == group.portfolioId }
                .sumOf { repayment ->
                    val loan = repayment.loan ?: return@sumOf 0
                    notificationEventPublisher.publish(
                        tenantId = group.tenantId,
                        portfolioId = group.portfolioId,
                        eventType = NotificationEventType.REPAYMENT_MISSED,
                        title = "Repayment missed: ${loan.loanCode}",
                        message = "Period ${repayment.periodNumber} repayment was due on ${repayment.dueDate}.",
                        referenceType = "Loan",
                        referenceId = loan.id,
                        offsetDays = group.offsetDays,
                        loanCreatedBy = loan.createdBy,
                        loanAssignedTo = loan.assignedTo,
                    )
                }
        }
    }

    private fun processLoanOverdue(): Int {
        return forEachOffset(NotificationEventType.LOAN_OVERDUE) { group ->
            val targetDate = group.today().minusDays(group.offsetDays.toLong())
            listOf(RepaymentStatus.PENDING, RepaymentStatus.OVERDUE, RepaymentStatus.PARTIAL)
                .flatMap { status -> repaymentScheduleRepository.findByDueDateAndStatus(targetDate, status) }
                .filter { it.loan?.tenantId == group.tenantId && it.loan?.portfolio?.id == group.portfolioId }
                .mapNotNull { it.loan }
                .distinctBy { it.id }
                .sumOf { loan ->
                    notificationEventPublisher.publish(
                        tenantId = group.tenantId,
                        portfolioId = group.portfolioId,
                        eventType = NotificationEventType.LOAN_OVERDUE,
                        title = "Loan overdue: ${loan.loanCode}",
                        message = "One or more repayments are overdue for this loan.",
                        referenceType = "Loan",
                        referenceId = loan.id,
                        offsetDays = group.offsetDays,
                        loanCreatedBy = loan.createdBy,
                        loanAssignedTo = loan.assignedTo,
                    )
                }
        }
    }

    private fun processLoanMaturingSoon(): Int {
        return forEachOffset(NotificationEventType.LOAN_MATURING_SOON) { group ->
            val targetDate = group.today().plusDays(group.offsetDays.toLong())
            loanRepository.findByTenantIdAndStatusInWithLender(group.tenantId, listOf(LoanStatus.ACTIVE))
                .filter { it.maturityDate == targetDate && it.portfolio?.id == group.portfolioId }
                .sumOf { loan ->
                    notificationEventPublisher.publish(
                        tenantId = group.tenantId,
                        portfolioId = group.portfolioId,
                        eventType = NotificationEventType.LOAN_MATURING_SOON,
                        title = "Loan maturing soon: ${loan.loanCode}",
                        message = "Loan matures on ${loan.maturityDate}.",
                        referenceType = "Loan",
                        referenceId = loan.id,
                        offsetDays = group.offsetDays,
                        loanCreatedBy = loan.createdBy,
                        loanAssignedTo = loan.assignedTo,
                    )
                }
        }
    }

    private fun processTaskDueSoon(): Int {
        return forEachOffset(NotificationEventType.TASK_DUE_SOON) { group ->
            val targetDate = group.today().plusDays(group.offsetDays.toLong())
            taskRepository.findByTenantIdAndDueDate(group.tenantId, targetDate)
                .filter { it.status != TaskStatus.COMPLETED && it.status != TaskStatus.CANCELLED }
                .filter { it.category != TaskCategory.REPAYMENT }
                .sumOf { task ->
                    notificationEventPublisher.publish(
                        tenantId = group.tenantId,
                        portfolioId = group.portfolioId,
                        eventType = NotificationEventType.TASK_DUE_SOON,
                        title = "Task due soon: ${task.title}",
                        message = "Task is due on ${task.dueDate}.",
                        referenceType = "Task",
                        referenceId = task.id,
                        offsetDays = group.offsetDays,
                        taskAssignedTo = task.assignedTo,
                    )
                }
        }
    }

    private fun processTaskOverdue(): Int {
        return forEachOffset(NotificationEventType.TASK_OVERDUE) { group ->
            val targetDate = group.today().minusDays(group.offsetDays.toLong())
            taskRepository.findByTenantIdAndDueDate(group.tenantId, targetDate)
                .filter { it.status != TaskStatus.COMPLETED && it.status != TaskStatus.CANCELLED }
                .filter { it.category != TaskCategory.REPAYMENT }
                .sumOf { task ->
                    notificationEventPublisher.publish(
                        tenantId = group.tenantId,
                        portfolioId = group.portfolioId,
                        eventType = NotificationEventType.TASK_OVERDUE,
                        title = "Task overdue: ${task.title}",
                        message = "Task was due on ${task.dueDate}.",
                        referenceType = "Task",
                        referenceId = task.id,
                        offsetDays = group.offsetDays,
                        taskAssignedTo = task.assignedTo,
                    )
                }
        }
    }

    private fun forEachOffset(
        eventType: NotificationEventType,
        block: (ReminderGroup) -> Int
    ): Int {
        return subscriptionRepository.findByEventTypeAndIsActiveTrue(eventType)
            .mapNotNull { it.toReminderGroup(eventType) }
            .distinct()
            .sumOf { group ->
                runCatching { block(group) }
                    .onFailure { log.warn("Failed subscription reminder group {}: {}", group, it.message) }
                    .getOrDefault(0)
            }
    }

    private fun NotificationSubscription.toReminderGroup(eventType: NotificationEventType): ReminderGroup? {
        val tenantId = tenantId ?: return null
        val portfolioId = portfolio?.id ?: return null
        val offsetDays = conditions?.let {
            runCatching { objectMapper.readValue(it, NotificationSubscriptionConditions::class.java).offsetDays }
                .getOrNull()
        } ?: eventType.defaultOffsetDays ?: return null
        // Capture the portfolio's IANA timezone here so the dispatch loop later anchors on the
        // user's local calendar day, not the server's UTC day. Each group gets its own "today"
        // via group.today() instead of a single shared one — without this a daily reminder
        // could fire a day late for users far from UTC.
        val timezone = portfolio?.timezone
        return ReminderGroup(tenantId = tenantId, portfolioId = portfolioId, offsetDays = offsetDays, timezone = timezone)
    }

    private data class ReminderGroup(
        val tenantId: UUID,
        val portfolioId: UUID,
        val offsetDays: Int,
        val timezone: String?,
    ) {
        /** Resolves "today" using the portfolio's timezone (UTC fallback for null/blank). */
        fun today(): LocalDate = com.credilink.util.AnalyticsHelpers.todayIn(timezone)
    }
}
