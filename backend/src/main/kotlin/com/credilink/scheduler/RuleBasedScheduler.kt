package com.credilink.scheduler

import com.credilink.entity.Task
import com.credilink.enums.*
import com.credilink.repository.*
import com.credilink.service.NotificationService
import com.credilink.service.EmailService
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.text.NumberFormat
import java.time.LocalDate
import java.util.Locale
import java.util.UUID

/**
 * Processes configurable portfolio reminder rules and task automation rules.
 *
 * Reads from:
 * - portfolio_reminder_rules (REPAYMENT_*, TASK_* triggers)
 * - task_automation_rules (REPAYMENT_APPROACHING, LOAN_MATURITY_APPROACHING, RECURRING)
 *
 * Runs daily at 7:30 AM. Each rule is evaluated against current data,
 * and notifications/tasks are created as needed.
 */
@Component
class RuleBasedScheduler(
    private val reminderRuleRepository: PortfolioReminderRuleRepository,
    private val taskAutomationRuleRepository: TaskAutomationRuleRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val loanRepository: LoanRepository,
    private val taskRepository: TaskRepository,
    private val portfolioRepository: PortfolioRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val notificationService: NotificationService,
    private val emailService: EmailService
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Processes repayment and task reminder rules.
     * Sends notifications to members with matching audience roles.
     */
    @Scheduled(cron = "0 30 7 * * *")
    @SchedulerLock(name = "processReminderRules", lockAtMostFor = "15m", lockAtLeastFor = "1m")
    @Transactional(readOnly = true)
    fun processReminderRules() {
        val today = LocalDate.now()
        val portfolios = portfolioRepository.findAll()
        var sent = 0

        for (portfolio in portfolios) {
            val portfolioId = portfolio.id ?: continue
            val tenantId = portfolio.tenantId ?: continue
            val rules = reminderRuleRepository.findByPortfolioIdOrderByDaysOffsetAsc(portfolioId)
                .filter { it.isActive }

            for (rule in rules) {
                try {
                    when {
                        rule.triggerType.startsWith("REPAYMENT_") -> {
                            sent += processRepaymentRule(rule.triggerType, rule.daysOffset, rule.channels, rule.audienceRoles, tenantId, portfolioId, today)
                        }
                        rule.triggerType.startsWith("TASK_") -> {
                            sent += processTaskRule(rule.triggerType, rule.daysOffset, rule.channels, rule.audienceRoles, tenantId, portfolioId, today)
                        }
                        // EVENT_* triggers are handled by EventAlertService (not time-based)
                    }
                } catch (e: Exception) {
                    log.warn("Failed to process reminder rule {} for portfolio {}: {}", rule.id, portfolioId, e.message)
                }
            }
        }

        if (sent > 0) log.info("Reminder rules processed: {} notifications sent", sent)
    }

    /**
     * Processes task automation rules (creates tasks automatically).
     * Handles REPAYMENT_APPROACHING, LOAN_MATURITY_APPROACHING, and RECURRING triggers.
     */
    @Scheduled(cron = "0 0 7 * * *")
    @SchedulerLock(name = "processTaskAutomationRules", lockAtMostFor = "15m", lockAtLeastFor = "1m")
    @Transactional
    fun processTaskAutomationRules() {
        val today = LocalDate.now()
        val portfolios = portfolioRepository.findAll()
        var created = 0

        for (portfolio in portfolios) {
            val portfolioId = portfolio.id ?: continue
            val tenantId = portfolio.tenantId ?: continue
            val rules = taskAutomationRuleRepository.findByPortfolioIdOrderByCreatedAtAsc(portfolioId)
                .filter { it.isActive }

            for (rule in rules) {
                try {
                    when (rule.triggerType) {
                        "REPAYMENT_APPROACHING" -> {
                            created += createRepaymentApproachingTasks(rule, tenantId, portfolioId, today)
                        }
                        "LOAN_MATURITY_APPROACHING" -> {
                            created += createMaturityApproachingTasks(rule, tenantId, portfolioId, today)
                        }
                        "RECURRING" -> {
                            if (today.dayOfMonth == (rule.cronDayOfMonth ?: 1)) {
                                created += createRecurringTask(rule, tenantId, portfolioId, today)
                            }
                        }
                        // NEW_LENDER and LOAN_STATUS_CHANGED are event-driven, not scheduled
                    }
                } catch (e: Exception) {
                    log.warn("Failed to process task rule {} for portfolio {}: {}", rule.id, portfolioId, e.message)
                }
            }
        }

        if (created > 0) log.info("Task automation rules processed: {} tasks created", created)
    }

    // ── Repayment reminder rules ──

    private fun processRepaymentRule(
        triggerType: String, daysOffset: Int, channels: List<String>, audienceRoles: List<String>,
        tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val targetDate = when (triggerType) {
            "REPAYMENT_BEFORE_DUE" -> today.plusDays(daysOffset.toLong())
            "REPAYMENT_ON_DUE" -> today
            "REPAYMENT_AFTER_DUE" -> today.minusDays(daysOffset.toLong())
            "REPAYMENT_BEFORE_MATURITY" -> today.plusDays(daysOffset.toLong())
            else -> return 0
        }

        val repayments = if (triggerType == "REPAYMENT_BEFORE_MATURITY") {
            // Check loan maturity dates
            val loans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE))
                .filter { it.maturityDate == targetDate && it.portfolio?.id == portfolioId }
            return notifyMembersForLoans(loans.map { Pair(it.loanCode ?: "?", it.id!!) }, "Loan maturity approaching", channels, audienceRoles, tenantId, portfolioId)
        } else {
            val status = if (triggerType == "REPAYMENT_AFTER_DUE") RepaymentStatus.OVERDUE else RepaymentStatus.PENDING
            repaymentScheduleRepository.findByDueDateAndStatus(targetDate, status)
                .filter { it.loan?.tenantId == tenantId }
        }

        var sent = 0
        for (rep in repayments) {
            val loan = rep.loan ?: continue
            if (loan.portfolio?.id != portfolioId) continue
            val label = when (triggerType) {
                "REPAYMENT_AFTER_DUE" -> "Overdue: ${loan.loanCode} — ${formatCurrency(rep.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "USD")}"
                else -> "Due ${rep.dueDate}: ${loan.loanCode} — ${formatCurrency(rep.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "USD")}"
            }
            sent += notifyMembers(label, channels, audienceRoles, tenantId, portfolioId, "LOAN", loan.id)
        }
        return sent
    }

    // ── Task reminder rules ──

    private fun processTaskRule(
        triggerType: String, daysOffset: Int, channels: List<String>, audienceRoles: List<String>,
        tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val targetDate = when (triggerType) {
            "TASK_BEFORE_DEADLINE" -> today.plusDays(daysOffset.toLong())
            "TASK_ON_DEADLINE" -> today
            "TASK_AFTER_DEADLINE" -> today.minusDays(daysOffset.toLong())
            else -> return 0
        }

        val tasks = taskRepository.findByTenantIdAndDueDate(tenantId, targetDate)
            .filter { it.status != TaskStatus.COMPLETED && it.status != TaskStatus.CANCELLED }

        var sent = 0
        for (task in tasks) {
            val label = when (triggerType) {
                "TASK_AFTER_DEADLINE" -> "Overdue task: ${task.title}"
                else -> "Task due ${task.dueDate}: ${task.title}"
            }
            sent += notifyMembers(label, channels, audienceRoles, tenantId, portfolioId, "TASK", task.id)
        }
        return sent
    }

    // ── Task automation ──

    private fun createRepaymentApproachingTasks(
        rule: com.credilink.entity.TaskAutomationRule, tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val targetDate = today.plusDays(rule.daysOffset.toLong())
        val repayments = repaymentScheduleRepository.findByDueDateAndStatus(targetDate, RepaymentStatus.PENDING)
            .filter { it.loan?.tenantId == tenantId && it.loan?.portfolio?.id == portfolioId }

        var created = 0
        for (rep in repayments) {
            val loan = rep.loan ?: continue
            // Avoid duplicate tasks
            val existing = taskRepository.findByLoanIdAndAutomationRuleName(loan.id!!, rule.taskTitle)
            if (existing.isNotEmpty()) continue

            val assignee = findMemberByRole(portfolioId, rule.assigneeRole)
            taskRepository.save(Task().apply {
                this.tenantId = tenantId
                this.title = "${rule.taskTitle} — ${loan.loanCode} Period ${rep.periodNumber}"
                this.description = rule.taskDescription
                this.category = TaskCategory.valueOf(rule.category.uppercase())
                this.priority = TaskPriority.valueOf(rule.priority)
                this.status = TaskStatus.OPEN
                this.assignedTo = assignee
                this.assignedBy = assignee ?: portfolioRepository.findById(portfolioId).orElse(null)?.ownerId
                this.loanId = loan.id
                this.dueDate = rep.dueDate
                this.automationRuleId = rule.id
                this.automationRuleName = rule.taskTitle
            })
            created++
        }
        return created
    }

    private fun createMaturityApproachingTasks(
        rule: com.credilink.entity.TaskAutomationRule, tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val targetDate = today.plusDays(rule.daysOffset.toLong())
        val loans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE))
            .filter { it.maturityDate == targetDate && it.portfolio?.id == portfolioId }

        var created = 0
        for (loan in loans) {
            val existing = taskRepository.findByLoanIdAndAutomationRuleName(loan.id!!, rule.taskTitle)
            if (existing.isNotEmpty()) continue

            val assignee = findMemberByRole(portfolioId, rule.assigneeRole)
            taskRepository.save(Task().apply {
                this.tenantId = tenantId
                this.title = "${rule.taskTitle} — ${loan.loanCode}"
                this.description = rule.taskDescription
                this.category = TaskCategory.valueOf(rule.category.uppercase())
                this.priority = TaskPriority.valueOf(rule.priority)
                this.status = TaskStatus.OPEN
                this.assignedTo = assignee
                this.assignedBy = assignee ?: portfolioRepository.findById(portfolioId).orElse(null)?.ownerId
                this.loanId = loan.id
                this.dueDate = loan.maturityDate
                this.automationRuleId = rule.id
                this.automationRuleName = rule.taskTitle
            })
            created++
        }
        return created
    }

    private fun createRecurringTask(
        rule: com.credilink.entity.TaskAutomationRule, tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val assignee = findMemberByRole(portfolioId, rule.assigneeRole)
        taskRepository.save(Task().apply {
            this.tenantId = tenantId
            this.title = "${rule.taskTitle} — ${today.month.name.lowercase().replaceFirstChar { it.uppercase() }} ${today.year}"
            this.description = rule.taskDescription
            this.category = TaskCategory.valueOf(rule.category.uppercase())
            this.priority = TaskPriority.valueOf(rule.priority)
            this.status = TaskStatus.OPEN
            this.assignedTo = assignee
            this.assignedBy = assignee ?: portfolioRepository.findById(portfolioId).orElse(null)?.ownerId
            this.dueDate = today.plusDays(7) // Due 7 days after creation
            this.automationRuleId = rule.id
            this.automationRuleName = rule.taskTitle
        })
        return 1
    }

    // ── Helpers ──

    private fun notifyMembers(
        message: String, channels: List<String>, audienceRoles: List<String>,
        tenantId: UUID, portfolioId: UUID, refType: String?, refId: UUID?
    ): Int {
        val members = portfolioMemberRepository.findByPortfolioId(portfolioId)
            .filter { audienceRoles.contains(it.portfolioRole?.name) }

        var sent = 0
        for (member in members) {
            val userId = member.userId ?: continue
            for (channel in channels) {
                try {
                    when (channel.lowercase()) {
                        "email" -> {
                            // Email handled separately — would need user email lookup
                        }
                        "sms" -> {
                            // SMS handled by NotificationService
                        }
                        else -> {}
                    }
                    // Always send in-app
                    notificationService.sendInApp(
                        tenantId = tenantId,
                        userId = userId,
                        type = NotificationType.REPAYMENT_REMINDER,
                        title = "Reminder",
                        message = message,
                        referenceType = refType,
                        referenceId = refId
                    )
                    sent++
                } catch (e: Exception) {
                    log.debug("Failed to notify member {}: {}", userId, e.message)
                }
            }
        }
        return sent
    }

    private fun notifyMembersForLoans(
        loans: List<Pair<String, UUID>>, title: String, channels: List<String>,
        audienceRoles: List<String>, tenantId: UUID, portfolioId: UUID
    ): Int {
        var sent = 0
        for ((loanCode, loanId) in loans) {
            sent += notifyMembers("$title: $loanCode", channels, audienceRoles, tenantId, portfolioId, "LOAN", loanId)
        }
        return sent
    }

    private fun findMemberByRole(portfolioId: UUID, roleName: String): UUID? {
        return portfolioMemberRepository.findByPortfolioId(portfolioId)
            .find { it.portfolioRole?.name == roleName }?.userId
    }

    private fun formatCurrency(amount: Double, currency: String): String = try {
        val format = NumberFormat.getCurrencyInstance(Locale.US)
        format.currency = java.util.Currency.getInstance(currency)
        format.format(amount)
    } catch (_: Exception) { "$currency ${"%.2f".format(amount)}" }
}
