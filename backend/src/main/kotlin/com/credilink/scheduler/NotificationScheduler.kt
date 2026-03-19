package com.credilink.scheduler

import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationType
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskStatus
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.StaffGroupMemberRepository
import com.credilink.repository.TaskRepository
import com.credilink.repository.TaskReminderRepository
import com.credilink.repository.TenantRepository
import com.credilink.service.EmailService
import com.credilink.service.NotificationService
import com.credilink.service.TaskService
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.text.NumberFormat
import java.time.Instant
import java.time.LocalDate
import java.util.Locale

@Component
class NotificationScheduler(
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val notificationService: NotificationService,
    private val emailService: EmailService,
    private val taskRepository: TaskRepository,
    private val staffGroupMemberRepository: StaffGroupMemberRepository,
    private val taskReminderRepository: TaskReminderRepository,
    private val tenantRepository: TenantRepository,
    private val taskService: TaskService,
    private val taskStatusHistoryService: com.credilink.service.TaskStatusHistoryService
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
                log.error("Failed to activate pending tasks for tenant {}: {}", tenant.id, e.message)
            }
        }
    }

    /**
     * Runs daily at 8:00 AM. Finds PENDING repayments due within the next 3 days
     * and sends reminders to investors.
     */
    @Scheduled(cron = "0 0 8 * * *")
    @SchedulerLock(name = "sendRepaymentReminders", lockAtMostFor = "10m", lockAtLeastFor = "1m")
    fun sendRepaymentReminders() {
        val today = LocalDate.now()
        val threeDaysFromNow = today.plusDays(3)

        val upcoming = repaymentScheduleRepository.findByDueDateBetweenAndStatus(
            today, threeDaysFromNow, RepaymentStatus.PENDING
        )

        log.info("Found {} upcoming repayments for reminder", upcoming.size)

        for (repayment in upcoming) {
            try {
                val loan = repayment.loan ?: continue
                val investor = loan.investor ?: continue
                val tenantId = repayment.tenantId ?: continue
                val investorName = "${investor.firstName} ${investor.surname}"
                val amount = formatCurrency(repayment.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "KES")

                // In-app notification
                notificationService.sendInApp(
                    tenantId = tenantId,
                    userId = investor.createdBy ?: continue,
                    type = NotificationType.REPAYMENT_REMINDER,
                    title = "Repayment Due — ${loan.loanCode}",
                    message = "Repayment of $amount for ${loan.loanCode} is due on ${repayment.dueDate}",
                    referenceType = "LOAN",
                    referenceId = loan.id
                )

                // Email notification
                if (!investor.email.isNullOrBlank()) {
                    emailService.sendRepaymentReminder(
                        tenantId = tenantId,
                        to = investor.email!!,
                        investorName = investorName,
                        loanCode = loan.loanCode!!,
                        amount = amount,
                        dueDate = repayment.dueDate.toString()
                    )
                }
            } catch (e: Exception) {
                log.error("Failed to send repayment reminder for schedule {}: {}", repayment.id, e.message)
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
        val today = LocalDate.now()

        val overdue = repaymentScheduleRepository.findByDueDateBeforeAndStatus(
            today, RepaymentStatus.PENDING
        )

        log.info("Found {} overdue repayments for alert", overdue.size)

        for (repayment in overdue) {
            try {
                val loan = repayment.loan ?: continue
                val investor = loan.investor ?: continue
                val tenantId = repayment.tenantId ?: continue
                val investorName = "${investor.firstName} ${investor.surname}"
                val amount = formatCurrency(repayment.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "KES")

                // In-app notification
                notificationService.sendInApp(
                    tenantId = tenantId,
                    userId = investor.createdBy ?: continue,
                    type = NotificationType.OVERDUE_ALERT,
                    title = "Overdue Payment — ${loan.loanCode}",
                    message = "Repayment of $amount for ${loan.loanCode} was due on ${repayment.dueDate} and is overdue",
                    referenceType = "LOAN",
                    referenceId = loan.id
                )

                // Email notification
                if (!investor.email.isNullOrBlank()) {
                    emailService.sendOverdueAlert(
                        tenantId = tenantId,
                        to = investor.email!!,
                        investorName = investorName,
                        loanCode = loan.loanCode!!,
                        amount = amount,
                        dueDate = repayment.dueDate.toString()
                    )
                }

                // Update repayment status to OVERDUE
                repayment.status = RepaymentStatus.OVERDUE
                repaymentScheduleRepository.save(repayment)
            } catch (e: Exception) {
                log.error("Failed to send overdue alert for schedule {}: {}", repayment.id, e.message)
            }
        }
    }

    /**
     * Runs daily at 8:30 AM. Finds group-assigned tasks due within the next 3 days
     * and sends reminders to all group members.
     */
    @Scheduled(cron = "0 30 8 * * *")
    @SchedulerLock(name = "sendGroupTaskReminders", lockAtMostFor = "10m", lockAtLeastFor = "1m")
    fun sendGroupTaskReminders() {
        val today = LocalDate.now()
        val threeDaysFromNow = today.plusDays(3)

        val upcomingTasks = taskRepository.findByDueDateBetweenAndStatusIn(
            today, threeDaysFromNow, listOf(TaskStatus.OPEN, TaskStatus.IN_PROGRESS)
        )

        val groupTasks = upcomingTasks.filter { it.assignedGroupId != null }
        log.info("Found {} group tasks due soon for reminder", groupTasks.size)

        for (task in groupTasks) {
            try {
                val tenantId = task.tenantId ?: continue
                val groupId = task.assignedGroupId ?: continue
                val members = staffGroupMemberRepository.findByGroupId(groupId)

                for (member in members) {
                    val userId = member.userId ?: continue
                    notificationService.sendInApp(
                        tenantId = tenantId,
                        userId = userId,
                        type = NotificationType.TASK_ASSIGNED,
                        title = "Task Due Soon - ${task.title}",
                        message = "Group task \"${task.title}\" is due on ${task.dueDate}",
                        referenceType = "TASK",
                        referenceId = task.id
                    )
                }
            } catch (e: Exception) {
                log.error("Failed to send group task reminder for task {}: {}", task.id, e.message)
            }
        }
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
                log.error("Failed to process task reminder {}: {}", reminder.id, e.message)
            }
        }
    }

    private fun formatCurrency(amount: Double, currency: String): String {
        val format = NumberFormat.getCurrencyInstance(Locale("en", "KE"))
        format.currency = java.util.Currency.getInstance(currency)
        return format.format(amount)
    }
}
