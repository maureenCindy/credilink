package com.credilink.scheduler

import com.credilink.entity.Task
import com.credilink.enums.LoanStatus
import com.credilink.enums.NotificationEventType
import com.credilink.enums.RepaymentStatus
import com.credilink.enums.TaskCategory
import com.credilink.enums.TaskPriority
import com.credilink.enums.TaskStatus
import com.credilink.repository.LoanRepository
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.RepaymentScheduleRepository
import com.credilink.repository.TaskAutomationRuleRepository
import com.credilink.repository.TaskRepository
import com.credilink.service.NotificationEventPublisher
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock
import org.slf4j.LoggerFactory
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.LocalDate
import java.util.UUID

/**
 * Auto-creates tasks from configurable task automation rules.
 *
 * Reads from `task_automation_rules` and processes:
 * - REPAYMENT_APPROACHING (N days before a repayment is due)
 * - LOAN_MATURITY_APPROACHING (N days before maturity)
 * - RECURRING (monthly on a specific day)
 *
 * NEW_LENDER and LOAN_STATUS_CHANGED are event-driven, not scheduled.
 *
 * Reminder dispatch (REPAYMENT_DUE_SOON, TASK_DUE_SOON, …) lives in
 * NotificationSubscriptionScheduler — driven by the subscription model. The legacy
 * portfolio_reminder_rules table and its dispatch path were removed.
 */
@Component
class RuleBasedScheduler(
    private val taskAutomationRuleRepository: TaskAutomationRuleRepository,
    private val repaymentScheduleRepository: RepaymentScheduleRepository,
    private val loanRepository: LoanRepository,
    private val taskRepository: TaskRepository,
    private val portfolioRepository: PortfolioRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val notificationEventPublisher: NotificationEventPublisher,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Processes task automation rules. Runs at 07:00 daily — chosen to land before the
     * subscription reminder scheduler (08:15) so newly-created tasks can fire TASK_DUE_SOON
     * subscriptions on the same tick.
     */
    @Scheduled(cron = "0 0 7 * * *")
    @SchedulerLock(name = "processTaskAutomationRules", lockAtMostFor = "15m", lockAtLeastFor = "1m")
    @Transactional
    fun processTaskAutomationRules() {
        val portfolios = portfolioRepository.findAll()
        var created = 0

        for (portfolio in portfolios) {
            val portfolioId = portfolio.id ?: continue
            val tenantId = portfolio.tenantId ?: continue
            // Per-portfolio "today" — uses the portfolio's configured timezone so that REPAYMENT_APPROACHING
            // and LOAN_MATURITY_APPROACHING land on the user's local calendar day rather than UTC. Without
            // this a user in UTC+8 with cron-tick 7am UTC would see day-boundary slip on their local view.
            val today = com.credilink.util.AnalyticsHelpers.todayIn(portfolio.timezone)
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
                        // NEW_LENDER and LOAN_STATUS_CHANGED are event-driven, not scheduled.
                    }
                } catch (e: Exception) {
                    log.warn("Failed to process task rule {} for portfolio {}: {}", rule.id, portfolioId, e.message)
                }
            }
        }

        if (created > 0) log.info("Task automation rules processed: {} tasks created", created)
    }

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
            val saved = taskRepository.save(Task().apply {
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
            publishAutoCreated(saved, tenantId, portfolioId, loan.loanCode)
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
            val saved = taskRepository.save(Task().apply {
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
            publishAutoCreated(saved, tenantId, portfolioId, loan.loanCode)
            created++
        }
        return created
    }

    private fun createRecurringTask(
        rule: com.credilink.entity.TaskAutomationRule, tenantId: UUID, portfolioId: UUID, today: LocalDate
    ): Int {
        val assignee = findMemberByRole(portfolioId, rule.assigneeRole)
        val saved = taskRepository.save(Task().apply {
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
        publishAutoCreated(saved, tenantId, portfolioId, null)
        return 1
    }

    /**
     * Fires TASK_ASSIGNED if the auto-created task got an assignee, TASK_CREATED otherwise.
     * Subscribers (typically the assignee via TASK_ASSIGNEE token, or the Owner via
     * PORTFOLIO_OWNER) get a heads-up. Without this the task lands silently.
     */
    private fun publishAutoCreated(saved: Task, tenantId: UUID, portfolioId: UUID, loanCode: String?) {
        val taskEvent = if (saved.assignedTo != null) NotificationEventType.TASK_ASSIGNED else NotificationEventType.TASK_CREATED
        notificationEventPublisher.publish(
            tenantId = tenantId,
            portfolioId = portfolioId,
            eventType = taskEvent,
            title = "Task auto-created: ${saved.title}",
            message = if (loanCode != null) "Auto-generated task on loan $loanCode." else "Auto-generated task.",
            referenceType = "Task",
            referenceId = saved.id,
            taskAssignedTo = saved.assignedTo,
        )
    }

    private fun findMemberByRole(portfolioId: UUID, roleName: String?): UUID? {
        if (roleName.isNullOrBlank()) return null
        return portfolioMemberRepository.findByPortfolioId(portfolioId)
            .find { it.portfolioRole?.name == roleName }?.userId
    }
}
