package com.credilink.service

import com.credilink.entity.NotificationSubscription
import com.credilink.entity.NotificationSubscriptionRecipient
import com.credilink.entity.Portfolio
import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationSubscriberType
import com.credilink.repository.NotificationSubscriptionRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Seeds sensible default notification subscriptions for a new portfolio.
 *
 * Recipients use ONLY dynamic subscriber types — never role IDs. At portfolio-creation time
 * the only existing role is the implicit Owner; all other roles are created by the Owner
 * later. Seeding with role IDs would be impossible and seeding with role names dead-end on
 * resolution. PORTFOLIO_OWNER and the assignee/creator dynamic types stay valid forever.
 *
 * Replaces the legacy ReminderRuleSeeder which wrote to portfolio_reminder_rules; that table
 * and code path are scheduled for removal in the same cleanup pass.
 */
@Component
class NotificationSubscriptionSeeder(
    private val subscriptionRepository: NotificationSubscriptionRepository,
    private val objectMapper: ObjectMapper,
) {
    private val log = LoggerFactory.getLogger(javaClass)

    fun seedDefaults(portfolio: Portfolio) {
        val tenantId = portfolio.tenantId ?: return
        val emailAndInApp = mutableSetOf(NotificationChannel.EMAIL, NotificationChannel.IN_APP)

        val subs = mutableListOf<NotificationSubscription>()

        // Repayment reminders — graduated lead-up (defaults to 3 days before; the Owner
        // can clone the subscription with different offsets for 7-day / 1-day variants).
        subs += build(
            portfolio = portfolio,
            tenantId = tenantId,
            name = "Repayment due soon",
            event = NotificationEventType.REPAYMENT_DUE_SOON,
            channels = emailAndInApp,
            recipients = dynamic(NotificationSubscriberType.LOAN_CREATOR, NotificationSubscriberType.PORTFOLIO_OWNER),
            offsetDays = 3,
        )

        subs += build(
            portfolio = portfolio,
            tenantId = tenantId,
            name = "Repayment missed",
            event = NotificationEventType.REPAYMENT_MISSED,
            channels = emailAndInApp,
            recipients = dynamic(NotificationSubscriberType.LOAN_CREATOR, NotificationSubscriberType.PORTFOLIO_OWNER),
            offsetDays = 1,
        )

        subs += build(
            portfolio = portfolio,
            tenantId = tenantId,
            name = "Loan overdue",
            event = NotificationEventType.LOAN_OVERDUE,
            channels = emailAndInApp,
            recipients = dynamic(NotificationSubscriberType.LOAN_CREATOR, NotificationSubscriberType.PORTFOLIO_OWNER),
            offsetDays = 1,
        )

        subs += build(
            portfolio = portfolio,
            tenantId = tenantId,
            name = "Loan maturing soon",
            event = NotificationEventType.LOAN_MATURING_SOON,
            channels = emailAndInApp,
            recipients = dynamic(NotificationSubscriberType.LOAN_CREATOR, NotificationSubscriberType.PORTFOLIO_OWNER),
            offsetDays = 14,
        )

        // Task reminders — non-repayment tasks (documents, custom)
        subs += build(
            portfolio = portfolio,
            tenantId = tenantId,
            name = "Task due soon",
            event = NotificationEventType.TASK_DUE_SOON,
            channels = emailAndInApp,
            recipients = dynamic(NotificationSubscriberType.TASK_ASSIGNEE, NotificationSubscriberType.PORTFOLIO_OWNER),
            offsetDays = 1,
        )

        subs += build(
            portfolio = portfolio,
            tenantId = tenantId,
            name = "Task overdue",
            event = NotificationEventType.TASK_OVERDUE,
            channels = emailAndInApp,
            recipients = dynamic(NotificationSubscriberType.TASK_ASSIGNEE, NotificationSubscriberType.PORTFOLIO_OWNER),
            offsetDays = 1,
        )

        // Lifecycle alerts — Owner only at seed time; broadens later as roles are created
        for (event in listOf(
            NotificationEventType.LOAN_CREATED,
            NotificationEventType.LOAN_ACTIVATED,
            NotificationEventType.LOAN_CLOSED,
            NotificationEventType.LOAN_REOPENED,
            NotificationEventType.LOAN_APPROVAL_REQUESTED,
            NotificationEventType.LOAN_APPROVED,
            NotificationEventType.LOAN_REJECTED,
            NotificationEventType.REPAYMENT_COMPLETED,
            NotificationEventType.TASK_ASSIGNED,
            NotificationEventType.TASK_COMPLETED,
        )) {
            subs += build(
                portfolio = portfolio,
                tenantId = tenantId,
                name = event.label,
                event = event,
                channels = emailAndInApp,
                recipients = dynamic(NotificationSubscriberType.PORTFOLIO_OWNER),
                offsetDays = null,
            )
        }

        subscriptionRepository.saveAll(subs)
        log.info("Seeded {} default notification subscriptions for portfolio {}", subs.size, portfolio.id)
    }

    private fun dynamic(vararg types: NotificationSubscriberType): List<NotificationSubscriptionRecipient> =
        types.map { type ->
            NotificationSubscriptionRecipient().apply {
                this.subscriberType = type
                this.subscriberId = null
            }
        }

    private fun build(
        portfolio: Portfolio,
        tenantId: java.util.UUID,
        name: String,
        event: NotificationEventType,
        channels: MutableSet<NotificationChannel>,
        recipients: List<NotificationSubscriptionRecipient>,
        offsetDays: Int?,
    ): NotificationSubscription {
        val subscription = NotificationSubscription().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            this.name = name
            this.eventType = event
            this.channels = channels
            this.conditions = offsetDays?.let {
                objectMapper.writeValueAsString(NotificationSubscriptionConditions(offsetDays = it))
            }
        }
        subscription.replaceRecipients(recipients)
        return subscription
    }
}
