package com.credilink.service

import com.credilink.entity.PortfolioReminderRule
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.PortfolioReminderRuleRepository
import com.credilink.repository.PortfolioRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

data class ReminderRuleResponse(
    val id: String,
    val triggerType: String,
    val daysOffset: Int,
    val channels: List<String>,
    val audienceRoles: List<String>,
    val isActive: Boolean
)

data class ReminderDefaultsResponse(
    val quietHoursStart: String,
    val quietHoursEnd: String,
    val maxRemindersPerLoan: Int
)

data class ReminderConfigResponse(
    val rules: List<ReminderRuleResponse>,
    val eventAlerts: List<ReminderRuleResponse>,
    val defaults: ReminderDefaultsResponse
)

data class CreateReminderRuleRequest(
    val triggerType: String,
    val daysOffset: Int,
    val channels: List<String>,
    val audienceRoles: List<String>
)

data class UpdateReminderRuleRequest(
    val triggerType: String? = null,
    val daysOffset: Int? = null,
    val channels: List<String>? = null,
    val audienceRoles: List<String>? = null,
    val isActive: Boolean? = null
)

data class UpdateReminderDefaultsRequest(
    val quietHoursStart: String? = null,
    val quietHoursEnd: String? = null,
    val maxRemindersPerLoan: Int? = null
)

@Service
class ReminderRuleService(
    private val ruleRepository: PortfolioReminderRuleRepository,
    private val portfolioRepository: PortfolioRepository
) {

    companion object {
        fun isEventTrigger(type: String) = type.startsWith("EVENT_")
    }

    @Transactional(readOnly = true)
    fun getConfig(portfolioId: UUID, tenantId: UUID): ReminderConfigResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        val allRules = ruleRepository.findByPortfolioIdOrderByDaysOffsetAsc(portfolioId)

        val (events, reminders) = allRules.partition { isEventTrigger(it.triggerType) }

        return ReminderConfigResponse(
            rules = reminders.map { it.toResponse() },
            eventAlerts = events.map { it.toResponse() },
            defaults = ReminderDefaultsResponse(
                quietHoursStart = portfolio.quietHoursStart,
                quietHoursEnd = portfolio.quietHoursEnd,
                maxRemindersPerLoan = portfolio.maxRemindersPerLoan
            )
        )
    }

    @Transactional
    fun createRule(portfolioId: UUID, tenantId: UUID, request: CreateReminderRuleRequest): ReminderRuleResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        val rule = PortfolioReminderRule().apply {
            this.portfolio = portfolio
            this.triggerType = request.triggerType
            this.daysOffset = request.daysOffset
            this.channels = request.channels
            this.audienceRoles = request.audienceRoles
        }

        return ruleRepository.save(rule).toResponse()
    }

    @Transactional
    fun updateRule(portfolioId: UUID, ruleId: UUID, tenantId: UUID, request: UpdateReminderRuleRequest): ReminderRuleResponse {
        val rule = ruleRepository.findById(ruleId).orElseThrow {
            IllegalArgumentException("Rule not found")
        }

        request.triggerType?.let { rule.triggerType = it }
        request.daysOffset?.let { rule.daysOffset = it }
        request.channels?.let { rule.channels = it }
        request.audienceRoles?.let { rule.audienceRoles = it }
        request.isActive?.let { rule.isActive = it }
        rule.updatedAt = Instant.now()

        return ruleRepository.save(rule).toResponse()
    }

    @Transactional
    fun deleteRule(portfolioId: UUID, ruleId: UUID, tenantId: UUID) {
        ruleRepository.deleteByIdAndPortfolioId(ruleId, portfolioId)
    }

    @Transactional
    fun updateDefaults(portfolioId: UUID, tenantId: UUID, request: UpdateReminderDefaultsRequest): ReminderDefaultsResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")

        request.quietHoursStart?.let { portfolio.quietHoursStart = it }
        request.quietHoursEnd?.let { portfolio.quietHoursEnd = it }
        request.maxRemindersPerLoan?.let { portfolio.maxRemindersPerLoan = it }
        portfolioRepository.save(portfolio)

        return ReminderDefaultsResponse(
            quietHoursStart = portfolio.quietHoursStart,
            quietHoursEnd = portfolio.quietHoursEnd,
            maxRemindersPerLoan = portfolio.maxRemindersPerLoan
        )
    }

    private fun PortfolioReminderRule.toResponse() = ReminderRuleResponse(
        id = id.toString(),
        triggerType = triggerType,
        daysOffset = daysOffset,
        channels = channels,
        audienceRoles = audienceRoles,
        isActive = isActive
    )
}
