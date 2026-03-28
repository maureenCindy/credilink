package com.credilink.service

import com.credilink.entity.Portfolio
import com.credilink.entity.PortfolioReminderRule
import com.credilink.repository.PortfolioReminderRuleRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Seeds sensible default reminder rules and event alerts for a new portfolio.
 *
 * Defaults are designed from the borrower's perspective:
 * - Repayment reminders at 7 days, 3 days, 1 day before, and 1 day after (overdue)
 * - Task reminders at 3 days before and on deadline
 * - Key event alerts: loan created, repayment received, loan status changed, loan maturing
 */
@Component
class ReminderRuleSeeder(
    private val ruleRepository: PortfolioReminderRuleRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun seedDefaults(portfolio: Portfolio) {
        val rules = mutableListOf<PortfolioReminderRule>()

        // Repayment reminders
        rules += rule(portfolio, "REPAYMENT_BEFORE_DUE", 7, listOf("email"), listOf("Admin", "Finance"))
        rules += rule(portfolio, "REPAYMENT_BEFORE_DUE", 3, listOf("email"), listOf("Admin", "Finance"))
        rules += rule(portfolio, "REPAYMENT_BEFORE_DUE", 1, listOf("email", "sms"), listOf("Admin", "Finance"))
        rules += rule(portfolio, "REPAYMENT_AFTER_DUE", 1, listOf("email", "sms"), listOf("Admin"))

        // Task reminders
        rules += rule(portfolio, "TASK_BEFORE_DEADLINE", 3, listOf("email"), listOf("Admin", "Loan Officer"))
        rules += rule(portfolio, "TASK_ON_DEADLINE", 0, listOf("email", "sms"), listOf("Admin", "Loan Officer"))

        // Event alerts
        rules += rule(portfolio, "EVENT_LOAN_CREATED", 0, listOf("email"), listOf("Admin"))
        rules += rule(portfolio, "EVENT_REPAYMENT_RECEIVED", 0, listOf("email"), listOf("Admin", "Finance"))
        rules += rule(portfolio, "EVENT_LOAN_STATUS_CHANGED", 0, listOf("email"), listOf("Admin"))
        rules += rule(portfolio, "EVENT_LOAN_MATURING", 0, listOf("email"), listOf("Admin", "Finance"))

        ruleRepository.saveAll(rules)
        log.info("Seeded {} default reminder/alert rules for portfolio {}", rules.size, portfolio.id)
    }

    private fun rule(
        portfolio: Portfolio,
        triggerType: String,
        daysOffset: Int,
        channels: List<String>,
        audienceRoles: List<String>
    ) = PortfolioReminderRule().apply {
        this.portfolio = portfolio
        this.triggerType = triggerType
        this.daysOffset = daysOffset
        this.channels = channels
        this.audienceRoles = audienceRoles
    }
}
