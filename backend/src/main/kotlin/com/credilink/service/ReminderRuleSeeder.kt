package com.credilink.service

import com.credilink.entity.Portfolio
import com.credilink.entity.PortfolioReminderRule
import com.credilink.repository.PortfolioReminderRuleRepository
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Seeds sensible default reminder rules and event alerts for a new portfolio.
 *
 * Audience uses ONLY special tokens — never role names. At portfolio-creation time the only
 * existing role is the implicit Owner; all other roles are created by the Owner later. Seeding
 * with role names like "Admin" or "Finance" would create dead rules that fire to no one until
 * the Owner re-assigns audience. Tokens stay valid forever:
 *   @portfolio_owner — tenant Owner (always exists)
 *   @loan_creator    — whoever made the loan (always set on loan create)
 *
 * The Owner can edit any seeded rule to broaden audience to specific roles once they exist.
 */
@Component
class ReminderRuleSeeder(
    private val ruleRepository: PortfolioReminderRuleRepository
) {
    private val log = LoggerFactory.getLogger(javaClass)

    private companion object {
        const val OWNER = "@portfolio_owner"
        const val CREATOR = "@loan_creator"
        const val TASK_ASSIGNEE = "@task_assignee"
    }

    fun seedDefaults(portfolio: Portfolio) {
        val rules = mutableListOf<PortfolioReminderRule>()

        // Repayment reminders — borrower-facing pre-due ramp + overdue alert
        rules += rule(portfolio, "REPAYMENT_BEFORE_DUE", 7, listOf("email", "in_app"), listOf(CREATOR, OWNER))
        rules += rule(portfolio, "REPAYMENT_BEFORE_DUE", 3, listOf("email", "in_app"), listOf(CREATOR, OWNER))
        rules += rule(portfolio, "REPAYMENT_BEFORE_DUE", 1, listOf("email", "in_app"), listOf(CREATOR, OWNER))
        rules += rule(portfolio, "REPAYMENT_ON_DUE", 0, listOf("email", "in_app"), listOf(CREATOR, OWNER))
        rules += rule(portfolio, "REPAYMENT_AFTER_DUE", 1, listOf("email", "in_app"), listOf(CREATOR, OWNER))
        rules += rule(portfolio, "REPAYMENT_AFTER_DUE", 7, listOf("email", "in_app"), listOf(CREATOR, OWNER))

        // Weekly look-ahead — single roll-up to the Owner Monday morning
        rules += rule(portfolio, "REPAYMENT_DIGEST_WEEKLY", 0, listOf("email", "in_app"), listOf(OWNER))

        // Loan maturity — separate from individual repayment due (relevant for balloon-style loans)
        rules += rule(portfolio, "REPAYMENT_BEFORE_MATURITY", 14, listOf("email", "in_app"), listOf(CREATOR, OWNER))

        // Task reminders — fire only on non-repayment tasks (documents, custom). Repayment tasks
        // are filtered out at dispatch time to avoid double-fire with the repayment rules above.
        rules += rule(portfolio, "TASK_BEFORE_DEADLINE", 3, listOf("email", "in_app"), listOf(TASK_ASSIGNEE, OWNER))
        rules += rule(portfolio, "TASK_ON_DEADLINE", 0, listOf("email", "in_app"), listOf(TASK_ASSIGNEE, OWNER))

        // Event alerts — go to Owner only at seed time; broaden later as roles are created
        rules += rule(portfolio, "EVENT_LOAN_CREATED", 0, listOf("email", "in_app"), listOf(OWNER))
        rules += rule(portfolio, "EVENT_REPAYMENT_RECEIVED", 0, listOf("email", "in_app"), listOf(OWNER))
        rules += rule(portfolio, "EVENT_LOAN_STATUS_CHANGED", 0, listOf("email", "in_app"), listOf(OWNER))
        rules += rule(portfolio, "EVENT_LOAN_MATURING", 0, listOf("email", "in_app"), listOf(OWNER))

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
