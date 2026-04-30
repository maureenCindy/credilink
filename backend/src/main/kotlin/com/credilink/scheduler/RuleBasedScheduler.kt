package com.credilink.scheduler

import com.credilink.entity.Task
import com.credilink.enums.*
import com.credilink.repository.*
import com.credilink.service.NotificationService
import com.credilink.service.EmailService
import com.credilink.service.NotificationSubscriptionConditions
import com.fasterxml.jackson.databind.ObjectMapper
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
    private val notificationSubscriptionRepository: NotificationSubscriptionRepository,
    private val notificationService: NotificationService,
    private val emailService: EmailService,
    private val audienceResolver: AudienceResolver,
    private val objectMapper: ObjectMapper,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Processes repayment and task reminder rules.
     * Sends notifications to members with matching audience roles.
     */
    @Scheduled(cron = "0 30 7 * * *")
    @SchedulerLock(name = "processReminderRules", lockAtMostFor = "15m", lockAtLeastFor = "1m")
    @Transactional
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
                        rule.triggerType == "REPAYMENT_DIGEST_WEEKLY" -> {
                            // Digest fires weekly on Monday — single roll-up per recipient.
                            if (today.dayOfWeek == java.time.DayOfWeek.MONDAY) {
                                sent += processWeeklyDigest(rule.channels, rule.audienceRoles, tenantId, portfolioId, today)
                            }
                        }
                        rule.triggerType.startsWith("REPAYMENT_") -> {
                            if (hasSubscriptionOverride(portfolioId, tenantId, rule.triggerType, rule.daysOffset)) continue
                            sent += processRepaymentRule(rule.triggerType, rule.daysOffset, rule.channels, rule.audienceRoles, tenantId, portfolioId, today)
                        }
                        rule.triggerType.startsWith("TASK_") -> {
                            if (hasSubscriptionOverride(portfolioId, tenantId, rule.triggerType, rule.daysOffset)) continue
                            sent += processTaskRule(rule.triggerType, rule.daysOffset, rule.channels, rule.audienceRoles, tenantId, portfolioId, today)
                        }
                        // EVENT_* triggers are now handled by notification subscriptions.
                    }
                } catch (e: Exception) {
                    log.warn("Failed to process reminder rule {} for portfolio {}: {}", rule.id, portfolioId, e.message)
                }
            }
        }

        if (sent > 0) log.info("Reminder rules processed: {} notifications sent", sent)
    }

    private fun hasSubscriptionOverride(portfolioId: UUID, tenantId: UUID, triggerType: String, daysOffset: Int): Boolean {
        val eventType = when (triggerType) {
            "REPAYMENT_BEFORE_DUE", "REPAYMENT_ON_DUE" -> NotificationEventType.REPAYMENT_DUE_SOON
            "REPAYMENT_AFTER_DUE" -> NotificationEventType.REPAYMENT_MISSED
            "REPAYMENT_BEFORE_MATURITY" -> NotificationEventType.LOAN_MATURING_SOON
            "TASK_BEFORE_DEADLINE", "TASK_ON_DEADLINE" -> NotificationEventType.TASK_DUE_SOON
            "TASK_AFTER_DEADLINE" -> NotificationEventType.TASK_OVERDUE
            else -> return false
        }

        return notificationSubscriptionRepository
            .findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(portfolioId, tenantId, eventType)
            .any { subscription ->
                val configuredOffset = subscription.conditions?.let {
                    runCatching { objectMapper.readValue(it, NotificationSubscriptionConditions::class.java).offsetDays }
                        .getOrNull()
                } ?: eventType.defaultOffsetDays
                configuredOffset == daysOffset
            }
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

        if (triggerType == "REPAYMENT_BEFORE_MATURITY") {
            val loans = loanRepository.findByTenantIdAndStatusInWithLender(tenantId, listOf(LoanStatus.ACTIVE))
                .filter { it.maturityDate == targetDate && it.portfolio?.id == portfolioId }
            var sent = 0
            for (loan in loans) {
                val ctx = AudienceResolver.Context(loanCreatedBy = loan.createdBy, loanAssignedTo = loan.assignedTo)
                val recipients = audienceResolver.resolve(audienceRoles, tenantId, portfolioId, ctx)
                sent += sendToRecipients(recipients, "Loan maturity approaching: ${loan.loanCode}", channels, tenantId, "LOAN", loan.id)
            }
            return sent
        }

        val status = if (triggerType == "REPAYMENT_AFTER_DUE") RepaymentStatus.OVERDUE else RepaymentStatus.PENDING
        val repayments = repaymentScheduleRepository.findByDueDateAndStatus(targetDate, status)
            .filter { it.loan?.tenantId == tenantId }

        // For overdue triggers, honour the per-portfolio cap on consecutive overdue alerts so
        // a row with many AFTER_DUE rules at staggered offsets goes silent after N reminders
        // instead of pinging the user every time a new offset hits.
        val cap = if (triggerType == "REPAYMENT_AFTER_DUE") {
            portfolioRepository.findById(portfolioId).orElse(null)?.maxRemindersPerLoan ?: Int.MAX_VALUE
        } else {
            Int.MAX_VALUE
        }

        var sent = 0
        for (rep in repayments) {
            val loan = rep.loan ?: continue
            if (loan.portfolio?.id != portfolioId) continue
            if (triggerType == "REPAYMENT_AFTER_DUE" && rep.overdueRemindersSent >= cap) {
                log.debug("Skipping overdue reminder for repayment {} — cap {} reached", rep.id, cap)
                continue
            }
            val label = when (triggerType) {
                "REPAYMENT_AFTER_DUE" -> "Overdue: ${loan.loanCode} — ${formatCurrency(rep.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "USD")}"
                else -> "Due ${rep.dueDate}: ${loan.loanCode} — ${formatCurrency(rep.expectedAmount?.toDouble() ?: 0.0, loan.currency ?: "USD")}"
            }
            val ctx = AudienceResolver.Context(loanCreatedBy = loan.createdBy, loanAssignedTo = loan.assignedTo)
            val recipients = audienceResolver.resolve(audienceRoles, tenantId, portfolioId, ctx)
            val delivered = sendToRecipients(recipients, label, channels, tenantId, "LOAN", loan.id)
            sent += delivered
            // Increment counter only when we actually delivered something — a no-recipient
            // resolve (e.g. all tokens empty for this row) shouldn't burn through the cap.
            if (triggerType == "REPAYMENT_AFTER_DUE" && delivered > 0) {
                rep.overdueRemindersSent += 1
                repaymentScheduleRepository.save(rep)
            }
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

        // Skip repayment-category tasks — those get their own cleaner reminders via the
        // REPAYMENT_* trigger family. Without this filter, every repayment auto-task triggers
        // both a repayment reminder AND a task reminder for the same logical event → noise.
        val tasks = taskRepository.findByTenantIdAndDueDate(tenantId, targetDate)
            .filter { it.status != TaskStatus.COMPLETED && it.status != TaskStatus.CANCELLED }
            .filter { it.category != TaskCategory.REPAYMENT }

        var sent = 0
        for (task in tasks) {
            val label = when (triggerType) {
                "TASK_AFTER_DEADLINE" -> "Overdue task: ${task.title}"
                else -> "Task due ${task.dueDate}: ${task.title}"
            }
            val ctx = AudienceResolver.Context(taskAssignedTo = task.assignedTo)
            val recipients = audienceResolver.resolve(audienceRoles, tenantId, portfolioId, ctx)
            sent += sendToRecipients(recipients, label, channels, tenantId, "TASK", task.id)
        }
        return sent
    }

    // ── Weekly digest ──

    /**
     * Sends one roll-up message per recipient listing all repayments due in the next 7 days
     * (today + 1..6). Cuts down on the per-repayment notification storm for portfolios with many
     * concurrent loans. Audience here is the digest rule's audience — typically the tenant Owner
     * or a "Finance" role that wants the planning view.
     */
    private fun processWeeklyDigest(
        channels: List<String>, audienceRoles: List<String>,
        tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val weekEnd = today.plusDays(6)
        val repayments = repaymentScheduleRepository.findByDueDateAndStatus(today, RepaymentStatus.PENDING) +
            (1..6).flatMap { offset ->
                repaymentScheduleRepository.findByDueDateAndStatus(today.plusDays(offset.toLong()), RepaymentStatus.PENDING)
            }
        val portfolioRepayments = repayments
            .filter { it.loan?.tenantId == tenantId && it.loan?.portfolio?.id == portfolioId }
            .sortedBy { it.dueDate }

        if (portfolioRepayments.isEmpty()) return 0

        val totalAmount = portfolioRepayments.sumOf { it.expectedAmount?.toDouble() ?: 0.0 }
        val currency = portfolioRepayments.firstOrNull()?.loan?.currency ?: "USD"
        val message = "${portfolioRepayments.size} repayment${if (portfolioRepayments.size == 1) "" else "s"} due " +
            "this week (${today} – ${weekEnd}) — total ${formatCurrency(totalAmount, currency)}"

        // Digest audience can include tokens; resolve without a per-loan context (tokens that
        // require loan context like @loan_creator simply contribute nothing here).
        val recipients = audienceResolver.resolve(audienceRoles, tenantId, portfolioId, AudienceResolver.Context())
        return sendToRecipients(recipients, message, channels, tenantId, "PORTFOLIO", portfolioId)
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
            val scheduleId = rep.id ?: continue
            val ruleId = rule.id ?: continue
            val existing = taskRepository.findByRepaymentScheduleIdAndAutomationRuleId(scheduleId, ruleId)
            if (existing != null) continue

            val assignee = findMemberByRole(portfolioId, rule.assigneeRole)
            taskRepository.save(Task().apply {
                this.tenantId = tenantId
                this.title = "${rule.taskTitle} — ${loan.loanCode} Period ${rep.periodNumber}"
                this.description = rule.taskDescription
                this.category = TaskCategory.valueOf(rule.category.uppercase())
                this.priority = TaskPriority.valueOf(rule.priority)
                this.status = TaskStatus.OPEN
                this.assignedTo = assignee
                this.loanId = loan.id
                this.repaymentScheduleId = scheduleId
                this.dueDate = rep.dueDate
                this.automationRuleId = ruleId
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
            this.dueDate = today.plusDays(7) // Due 7 days after creation
            this.automationRuleId = rule.id
            this.automationRuleName = rule.taskTitle
        })
        return 1
    }

    // ── Helpers ──

    /**
     * Fan-out helper: takes a pre-resolved set of user IDs and posts an in-app notification to
     * each. The audience tokens (@portfolio_owner, @loan_creator, @loan_assignee, role names)
     * are expanded by AudienceResolver before this is called — this layer only delivers.
     *
     * Email/SMS/WhatsApp are noted in the rule's channels list but only in-app delivery is
     * implemented today. The other channels are accepted for future wiring; no-op for now.
     */
    private fun sendToRecipients(
        recipients: Set<UUID>, message: String, channels: List<String>,
        tenantId: UUID, refType: String?, refId: UUID?
    ): Int {
        if (recipients.isEmpty()) return 0
        var sent = 0
        for (userId in recipients) {
            try {
                if ("in_app" in channels.map { it.lowercase() } || "email" in channels.map { it.lowercase() } || channels.isEmpty()) {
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
                }
                // Email/SMS/WhatsApp wiring lives in EmailService/NotificationService — kept out
                // of this hot path until those channels are productionised.
            } catch (e: Exception) {
                log.debug("Failed to notify user {}: {}", userId, e.message)
            }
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
