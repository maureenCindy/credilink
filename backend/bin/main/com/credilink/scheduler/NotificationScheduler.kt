package com.credilink.scheduler

import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationType
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskStatus
import com.credilink.repository.NotificationSubscriptionRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TaskReminderRepository
import com.credilink.repository.TenantRepository
import com.credilink.service.EmailService
import com.credilink.service.NotificationService
import com.credilink.service.NotificationSubscriptionConditions
import com.credilink.service.TaskService
import com.fasterxml.jackson.databind.ObjectMapper
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.util.Locale

@Component
class NotificationScheduler(
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val notificationService: NotificationService,
    private val emailService: EmailService,
    private val taskRepository: TaskRepository,
    private val taskReminderRepository: TaskReminderRepository,
    private val tenantRepository: TenantRepository,
    private val notificationSubscriptionRepository: NotificationSubscriptionRepository,
    private val taskService: TaskService,
    private val taskStatusHistoryService: com.credilink.service.TaskStatusHistoryService,
    private val objectMapper: ObjectMapper
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Runs daily at 7:00 AM. Activates PENDING repayment tasks whose due date
     * falls within the tenant's reminder window (today + taskReminderDaysBefore).
     */
    @Scheduled(cron = "0 0 7 * * *")
    @SchedulerLock(name = "activatePendingTasks", lockAtMostFor = "10m", lockAtLeastFor = "1m")
    @Transactional
    fun activatePendingTasks() {
        // Server "today" is acceptable here: this method only activates tasks within a
        // reminderDaysBefore *window*, not on a single calendar day, so a few-hour boundary
        // mismatch in timezone-distant tenants doesn't materially affect activation timing.
        // Per-portfolio timezone resolution would require iterating portfolios + an extra
        // query per portfolio — not worth the cost for window-based activation.
        val today = LocalDate.now()
        val tenants = tenantRepository.findAll()

        for (tenant in tenants) {
            try {
                val tenantId = tenant.id ?: continue
                val reminderDays = tenant.taskReminderDaysBefore.toLong()
                val cutoffDate = today.plusDays(reminderDays)

                val pendingTasks = taskRepository.findByTenantIdAndStatusAndCategoryAndDueDateLessThanEqual(
                    tenantId, TaskStatus.PENDING, TaskCategory.REPAYMENT, cutoffDate
                )

                for (task in pendingTasks) {
                    task.status = TaskStatus.OPEN
                    taskRepository.save(task)

                    taskStatusHistoryService.recordStatusChange(task, TaskStatus.PENDING, TaskStatus.OPEN, null)

                    // Create reminder for newly activated task
                    if (task.dueDate != null) {
                        taskService.createTaskReminder(task, tenantId)
                    }
                }

                if (pendingTasks.isNotEmpty()) {
                    log.info("Activated {} pending tasks for tenant {}", pendingTasks.size, tenantId)
                }
            } catch (e: Exception) {
                log.warn("Failed to activate pending tasks for tenant {}", tenant.id, e)
            }
        }
    }

    /**
     * Runs daily at 8:00 AM. Finds PENDING repayments due within the next 3 days
     * and sends reminders to lenders.
     */
    @Scheduled(cron = "0 0 8 * * *")
    @SchedulerLock(name = "sendRepaymentReminders", lockAtMostFor = "10m", lockAtLeastFor = "1m")
    fun sendRepaymentReminders() {
        // Use a generous server-side window to fetch candidates (covers any feasible portfolio
        // timezone offset). Per-loan filtering below applies the portfolio's local "today" so a
        // user in UTC+12 doesn't see reminders fire one calendar day off.
        val now = LocalDate.now()
        val fetchFloor = now.minusDays(1)
        val fetchCeiling = now.plusDays(4)

        val upcoming = repaymentScheduleRepository.findByDueDateBetweenAndStatus(
            fetchFloor, fetchCeiling, RepaymentStatus.PENDING
        )

        log.info("Found {} upcoming repayments for reminder", upcoming.size)

        for (repayment in upcoming) {
            try {
                val loan = repayment.loan ?: continue
                val lender = loan.lender ?: continue
                val tenantId = loan.tenantId ?: continue
                // Anchor the 0..3-day window in the loan's portfolio timezone. Without this
                // a user east of UTC could miss the reminder that should fire on their day-2.
                val today = com.credilink.util.AnalyticsHelpers.todayIn(loan.portfolio?.timezone)
                val due = repayment.dueDate ?: continue
                if (due.isBefore(today) || due.isAfter(today.plusDays(3))) continue
                val offsetDays = ChronoUnit.DAYS.between(today, due).toInt()
                if (hasSubscriptionOverride(loan.portfolio?.id, tenantId, NotificationEventType.REPAYMENT_DUE_SOON, offsetDays)) {
                    continue
                }
                val lenderName = "${lender.firstName} ${lender.surname}"
                val amount = formatCurrency(repayment.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "KES")

                // In-app notification
                notificationService.sendInApp(
                    tenantId = tenantId,
                    userId = lender.createdBy ?: continue,
                    type = NotificationType.REPAYMENT_REMINDER,
                    title = "Repayment Due — ${loan.loanCode}",
                    message = "Repayment of $amount for ${loan.loanCode} is due on ${repayment.dueDate}",
                    referenceType = "LOAN",
                    referenceId = loan.id
                )

                // Email notification
                if (!lender.email.isNullOrBlank()) {
                    emailService.sendRepaymentReminder(
                        tenantId = tenantId,
                        to = lender.email!!,
                        lenderName = lenderName,
                        loanCode = loan.loanCode!!,
                        amount = amount,
                        dueDate = repayment.dueDate.toString()
                    )
                }
            } catch (e: Exception) {
                log.warn("Failed to send repayment reminder for schedule {}", repayment.id, e)
            }
        }
    }

    /**
     * Runs daily at 9:00 AM. Finds PENDING repayments that are past due
     * and sends overdue alerts.
     */
    @Scheduled(cron = "0 0 9 * * *")
    @SchedulerLock(name = "sendOverdueAlerts", lockAtMostFor = "10m", lockAtLeastFor = "1m")
    fun sendOverdueAlerts() {
        // Same shape as sendRepaymentReminders: fetch with a generous window then re-filter
        // per loan using the portfolio's local "today" so timezone-distant users see the alert
        // on the right calendar day.
        val now = LocalDate.now()
        val fetchCeiling = now.plusDays(1)

        val overdue = repaymentScheduleRepository.findByDueDateBeforeAndStatus(
            fetchCeiling, RepaymentStatus.PENDING
        )

        log.info("Found {} overdue repayments for alert", overdue.size)

        for (repayment in overdue) {
            try {
                val loan = repayment.loan ?: continue
                val lender = loan.lender ?: continue
                val tenantId = loan.tenantId ?: continue
                val today = com.credilink.util.AnalyticsHelpers.todayIn(loan.portfolio?.timezone)
                val due = repayment.dueDate ?: continue
                // Skip if not yet overdue in the portfolio's local time — the wider fetch may
                // have included tomorrow-due rows for portfolios where it's still today.
                if (!due.isBefore(today)) continue
                val offsetDays = ChronoUnit.DAYS.between(due, today).toInt()
                val subscriptionHandlesOverdue = hasSubscriptionOverride(
                    loan.portfolio?.id,
                    tenantId,
                    NotificationEventType.REPAYMENT_MISSED,
                    offsetDays
                ) || hasSubscriptionOverride(
                    loan.portfolio?.id,
                    tenantId,
                    NotificationEventType.LOAN_OVERDUE,
                    offsetDays
                )
                if (subscriptionHandlesOverdue) {
                    repayment.status = RepaymentStatus.OVERDUE
                    repaymentScheduleRepository.save(repayment)
                    continue
                }
                val lenderName = "${lender.firstName} ${lender.surname}"
                val amount = formatCurrency(repayment.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "KES")

                // In-app notification
                notificationService.sendInApp(
                    tenantId = tenantId,
                    userId = lender.createdBy ?: continue,
                    type = NotificationType.OVERDUE_ALERT,
                    title = "Overdue Payment — ${loan.loanCode}",
                    message = "Repayment of $amount for ${loan.loanCode} was due on ${repayment.dueDate} and is overdue",
                    referenceType = "LOAN",
                    referenceId = loan.id
                )

                // Email notification
                if (!lender.email.isNullOrBlank()) {
                    emailService.sendOverdueAlert(
                        tenantId = tenantId,
                        to = lender.email!!,
                        lenderName = lenderName,
                        loanCode = loan.loanCode!!,
                        amount = amount,
                        dueDate = repayment.dueDate.toString()
                    )
                }

                // Update repayment status to OVERDUE
                repayment.status = RepaymentStatus.OVERDUE
                repaymentScheduleRepository.save(repayment)
            } catch (e: Exception) {
                log.warn("Failed to send overdue alert for schedule {}", repayment.id, e)
            }
        }
    }

    private fun hasSubscriptionOverride(
        portfolioId: java.util.UUID?,
        tenantId: java.util.UUID,
        eventType: NotificationEventType,
        offsetDays: Int
    ): Boolean {
        if (portfolioId == null) return false
        return notificationSubscriptionRepository
            .findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(portfolioId, tenantId, eventType)
            .any { subscription ->
                val configuredOffset = subscription.conditions?.let {
                    runCatching { objectMapper.readValue(it, NotificationSubscriptionConditions::class.java).offsetDays }
                        .getOrNull()
                } ?: eventType.defaultOffsetDays
                configuredOffset == offsetDays
            }
    }

    /**
     * Runs daily at 8:30 AM. Finds group-assigned tasks due within the next 3 days
     * and sends reminders to all group members.
     *
     * TODO: StaffGroupMember lookup removed — group task notifications are disabled
     *       until portfolio roles replace staff groups.
     */
    @Scheduled(cron = "0 30 8 * * *")
    @SchedulerLock(name = "sendGroupTaskReminders", lockAtMostFor = "10m", lockAtLeastFor = "1m")
    fun sendGroupTaskReminders() {
        log.debug("sendGroupTaskReminders is a no-op — staff group member lookup not yet replaced by portfolio roles")
    }

    /**
     * Runs every 5 minutes. Finds unsent task reminders where scheduledAt <= now
     * and sends in-app notifications.
     */
    @Scheduled(cron = "0 */5 * * * *")
    @SchedulerLock(name = "processTaskReminders", lockAtMostFor = "4m", lockAtLeastFor = "30s")
    @Transactional
    fun processTaskReminders() {
        val now = Instant.now()
        val reminders = taskReminderRepository.findByScheduledAtBeforeAndSentAtIsNull(now)

        log.info("Found {} task reminders to process", reminders.size)

        for (reminder in reminders) {
            try {
                val task = reminder.taskId?.let { taskRepository.findById(it).orElse(null) } ?: continue
                val tenantId = reminder.tenantId ?: continue
                val userId = reminder.userId ?: continue

                // Skip PENDING, completed, or cancelled tasks
                if (task.status == TaskStatus.PENDING || task.status == TaskStatus.COMPLETED || task.status == TaskStatus.CANCELLED) {
                    reminder.sentAt = now
                    taskReminderRepository.save(reminder)
                    continue
                }

                notificationService.sendInApp(
                    tenantId = tenantId,
                    userId = userId,
                    type = NotificationType.TASK_REMINDER,
                    title = "Task Reminder - ${task.title}",
                    message = "Task \"${task.title}\" is due on ${task.dueDate}",
                    referenceType = "TASK",
                    referenceId = task.id
                )

                reminder.sentAt = now
                taskReminderRepository.save(reminder)
            } catch (e: Exception) {
                log.warn("Failed to process task reminder {}", reminder.id, e)
            }
        }
    }

    private fun formatCurrency(amount: Double, currency: String): String {
        val format = NumberFormat.getCurrencyInstance(Locale("en", "KE"))
        format.currency = java.util.Currency.getInstance(currency)
        return format.format(amount)
    }
}
