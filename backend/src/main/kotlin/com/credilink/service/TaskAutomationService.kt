package com.credilink.service

import com.credilink.entity.Portfolio
import com.credilink.entity.TaskAutomationRule
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.TaskAutomationRuleRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

data class TaskRuleResponse(
    val id: String,
    val triggerType: String,
    val daysOffset: Int,
    val cronDayOfMonth: Int?,
    val loanStatusTrigger: String?,
    val taskTitle: String,
    val taskDescription: String?,
    val assigneeRole: String?,
    val priority: String,
    val category: String,
    val isActive: Boolean
)

data class CreateTaskRuleRequest(
    val triggerType: String,
    val daysOffset: Int = 0,
    val cronDayOfMonth: Int? = null,
    val loanStatusTrigger: String? = null,
    val taskTitle: String,
    val taskDescription: String? = null,
    val assigneeRole: String? = null,
    val priority: String = "MEDIUM",
    val category: String = "custom"
)

data class UpdateTaskRuleRequest(
    val triggerType: String? = null,
    val daysOffset: Int? = null,
    val cronDayOfMonth: Int? = null,
    val loanStatusTrigger: String? = null,
    val taskTitle: String? = null,
    val taskDescription: String? = null,
    val assigneeRole: String? = null,
    val priority: String? = null,
    val category: String? = null,
    val isActive: Boolean? = null
)

@Service
class TaskAutomationService(
    private val ruleRepository: TaskAutomationRuleRepository,
    private val portfolioRepository: PortfolioRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getRules(portfolioId: UUID, tenantId: UUID): List<TaskRuleResponse> {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        return ruleRepository.findByPortfolioIdOrderByCreatedAtAsc(portfolioId).map { it.toResponse() }
    }

    @Transactional
    fun createRule(portfolioId: UUID, tenantId: UUID, request: CreateTaskRuleRequest): TaskRuleResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        val rule = TaskAutomationRule().apply {
            this.portfolio = portfolio
            this.triggerType = request.triggerType
            this.daysOffset = request.daysOffset
            this.cronDayOfMonth = request.cronDayOfMonth
            this.loanStatusTrigger = request.loanStatusTrigger
            this.taskTitle = request.taskTitle
            this.taskDescription = request.taskDescription
            this.assigneeRole = request.assigneeRole
            this.priority = request.priority
            this.category = request.category
        }
        return ruleRepository.save(rule).toResponse()
    }

    @Transactional
    fun updateRule(portfolioId: UUID, ruleId: UUID, tenantId: UUID, request: UpdateTaskRuleRequest): TaskRuleResponse {
        val rule = ruleRepository.findById(ruleId).orElseThrow {
            ResourceNotFoundException("Rule not found")
        }
        request.triggerType?.let { rule.triggerType = it }
        request.daysOffset?.let { rule.daysOffset = it }
        request.cronDayOfMonth?.let { rule.cronDayOfMonth = it }
        request.loanStatusTrigger?.let { rule.loanStatusTrigger = it }
        request.taskTitle?.let { rule.taskTitle = it }
        request.taskDescription?.let { rule.taskDescription = it }
        request.assigneeRole?.let { rule.assigneeRole = it }
        request.priority?.let { rule.priority = it }
        request.category?.let { rule.category = it }
        request.isActive?.let { rule.isActive = it }
        rule.updatedAt = Instant.now()
        return ruleRepository.save(rule).toResponse()
    }

    @Transactional
    fun deleteRule(portfolioId: UUID, ruleId: UUID, tenantId: UUID) {
        ruleRepository.deleteByIdAndPortfolioId(ruleId, portfolioId)
    }

    /**
     * Seeds sensible default task automation rules for a new portfolio.
     *
     * Assignee is left null at seed time — the only role that exists at portfolio creation is
     * the implicit Owner, who has god-mode and never needs an auto-assigned task. The Owner
     * sets a real role on each rule once they've created custom roles. Until then, auto-tasks
     * land unassigned and show up in the "Unassigned" task bucket.
     */
    fun seedDefaults(portfolio: Portfolio) {
        val rules = listOf(
            TaskAutomationRule().apply {
                this.portfolio = portfolio
                this.triggerType = "REPAYMENT_APPROACHING"
                this.daysOffset = 14
                this.taskTitle = "Follow up on upcoming repayment"
                this.taskDescription = "Repayment is due in 14 days. Contact the lender to confirm payment arrangements."
                this.assigneeRole = null
                this.priority = "MEDIUM"
                this.category = "repayment"
            },
            TaskAutomationRule().apply {
                this.portfolio = portfolio
                this.triggerType = "NEW_LENDER"
                this.daysOffset = 0
                this.taskTitle = "Complete lender onboarding"
                this.taskDescription = "New lender added. Verify KYC documents, confirm contact details, and set up payment methods."
                this.assigneeRole = null
                this.priority = "HIGH"
                this.category = "document"
            },
            TaskAutomationRule().apply {
                this.portfolio = portfolio
                this.triggerType = "LOAN_MATURITY_APPROACHING"
                this.daysOffset = 30
                this.taskTitle = "Review loan for maturity"
                this.taskDescription = "Loan matures in 30 days. Review outstanding balance, confirm final payment, and prepare closure documentation."
                this.assigneeRole = null
                this.priority = "HIGH"
                this.category = "repayment"
            },
            TaskAutomationRule().apply {
                this.portfolio = portfolio
                this.triggerType = "RECURRING"
                this.cronDayOfMonth = 1
                this.taskTitle = "Prepare monthly portfolio report"
                this.taskDescription = "Generate and review the monthly portfolio performance report for the previous month."
                this.assigneeRole = null
                this.priority = "MEDIUM"
                this.category = "custom"
            },
            TaskAutomationRule().apply {
                this.portfolio = portfolio
                this.triggerType = "LOAN_STATUS_CHANGED"
                this.loanStatusTrigger = "CLOSED"
                this.taskTitle = "Initiate default recovery process"
                this.taskDescription = "Loan has been marked as defaulted. Review the account, contact the lender, and document recovery actions."
                this.assigneeRole = null
                this.priority = "URGENT"
                this.category = "custom"
            },
        )

        ruleRepository.saveAll(rules)
        log.info("Seeded {} default task automation rules for portfolio {}", rules.size, portfolio.id)
    }

    private fun TaskAutomationRule.toResponse() = TaskRuleResponse(
        id = id.toString(),
        triggerType = triggerType,
        daysOffset = daysOffset,
        cronDayOfMonth = cronDayOfMonth,
        loanStatusTrigger = loanStatusTrigger,
        taskTitle = taskTitle,
        taskDescription = taskDescription,
        assigneeRole = assigneeRole,
        priority = priority,
        category = category,
        isActive = isActive
    )
}
