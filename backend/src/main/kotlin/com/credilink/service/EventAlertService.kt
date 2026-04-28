package com.credilink.service

import com.credilink.enums.NotificationType
import com.credilink.repository.PortfolioReminderRuleRepository
import com.credilink.scheduler.AudienceResolver
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Propagation
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/**
 * Dispatches event-driven notifications using the EVENT_* rules stored in
 * portfolio_reminder_rules. Reminders/digests live in RuleBasedScheduler (time-based);
 * this service handles the event-driven path.
 *
 * Callers fire events at the point of action — loan created, payment received, task
 * completed, etc. We look up active rules of that event type for the portfolio, resolve
 * audience tokens + roles into user IDs, and post in-app notifications.
 *
 * REQUIRES_NEW: each event firing is in its own transaction so a notification failure
 * never rolls back the underlying business operation (creating a loan, completing a task).
 * Worst case: the event is silently lost — preferable to losing the loan.
 */
@Service
class EventAlertService(
    private val ruleRepository: PortfolioReminderRuleRepository,
    private val audienceResolver: AudienceResolver,
    private val notificationService: NotificationService,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Fires a single event. The eventType must match a triggerType registered in the
     * EVENT_ALERT_TYPES list — unknown types log a warning but do not throw.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    fun fire(
        eventType: String,
        tenantId: UUID,
        portfolioId: UUID,
        title: String,
        message: String,
        referenceType: String? = null,
        referenceId: UUID? = null,
        loanCreatedBy: UUID? = null,
        loanAssignedTo: UUID? = null,
        taskAssignedTo: UUID? = null,
    ) {
        if (!eventType.startsWith("EVENT_")) {
            log.warn("Refusing to fire non-event triggerType: {}", eventType)
            return
        }

        val rules = try {
            ruleRepository.findByPortfolioIdOrderByDaysOffsetAsc(portfolioId)
                .filter { it.isActive && it.triggerType == eventType }
        } catch (e: Exception) {
            log.warn("Event {} for portfolio {} — rule lookup failed: {}", eventType, portfolioId, e.message)
            return
        }

        if (rules.isEmpty()) return

        val ctx = AudienceResolver.Context(
            loanCreatedBy = loanCreatedBy,
            loanAssignedTo = loanAssignedTo,
            taskAssignedTo = taskAssignedTo,
        )
        val notifType = mapToNotificationType(eventType)

        for (rule in rules) {
            try {
                val recipients = audienceResolver.resolve(rule.audienceRoles, tenantId, portfolioId, ctx)
                for (userId in recipients) {
                    notificationService.sendInApp(
                        tenantId = tenantId,
                        userId = userId,
                        type = notifType,
                        title = title,
                        message = message,
                        referenceType = referenceType,
                        referenceId = referenceId,
                    )
                }
            } catch (e: Exception) {
                log.warn("Failed to dispatch event {} (rule {}): {}", eventType, rule.id, e.message)
            }
        }
    }

    /**
     * Maps event types to NotificationType for in-app classification. Most events fall under
     * SYSTEM_ALERT; specific ones get more precise types so the inbox can group/filter them.
     */
    private fun mapToNotificationType(eventType: String): NotificationType = when (eventType) {
        "EVENT_LOAN_SUBMITTED_FOR_APPROVAL" -> NotificationType.LOAN_APPROVAL_REQUESTED
        "EVENT_LOAN_APPROVED" -> NotificationType.LOAN_APPROVAL_GRANTED
        "EVENT_LOAN_REJECTED" -> NotificationType.LOAN_APPROVAL_REJECTED
        "EVENT_REPAYMENT_RECEIVED" -> NotificationType.PAYMENT_RECEIVED
        "EVENT_LOAN_MATURING" -> NotificationType.MATURITY_WARNING
        "EVENT_TASK_AUTO_CREATED" -> NotificationType.TASK_ASSIGNED
        "EVENT_TASK_COMPLETED" -> NotificationType.SYSTEM_ALERT
        else -> NotificationType.SYSTEM_ALERT
    }
}
