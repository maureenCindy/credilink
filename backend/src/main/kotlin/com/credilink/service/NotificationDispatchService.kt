package com.credilink.service

import com.credilink.entity.NotificationSubscription
import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationOffsetMode
import com.credilink.enums.NotificationSubscriberType
import com.credilink.enums.NotificationType
import com.credilink.repository.NotificationSubscriptionRepository
import com.credilink.repository.PortfolioMemberRepository
import com.credilink.repository.UserRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

data class NotificationEvent(
    val tenantId: UUID,
    val portfolioId: UUID,
    val eventType: NotificationEventType,
    val title: String,
    val message: String,
    val referenceType: String? = null,
    val referenceId: UUID? = null,
    val offsetDays: Int? = null,
    /** For LOAN_CREATOR / LOAN_ASSIGNEE / TASK_ASSIGNEE / PORTFOLIO_OWNER recipient resolution. */
    val loanCreatedBy: UUID? = null,
    val loanAssignedTo: UUID? = null,
    val taskAssignedTo: UUID? = null,
)

@Service
class NotificationDispatchService(
    private val subscriptionRepository: NotificationSubscriptionRepository,
    private val portfolioMemberRepository: PortfolioMemberRepository,
    private val userRepository: UserRepository,
    private val tenantRepository: com.credilink.repository.TenantRepository,
    private val notificationService: NotificationService,
    private val objectMapper: ObjectMapper
) {
    private val log = LoggerFactory.getLogger(javaClass)

    /**
     * Additive subscription dispatcher. Existing reminder/event code does not call this yet;
     * new event emitters can opt in without changing the current scheduler behavior.
     */
    @Transactional
    fun dispatch(event: NotificationEvent): Int {
        val subscriptions = subscriptionRepository.findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(
            event.portfolioId,
            event.tenantId,
            event.eventType
        )
        if (subscriptions.isEmpty()) return 0

        var deliveries = 0
        for (subscription in subscriptions) {
            if (!subscription.matchesOffset(event)) continue
            val recipientIds = resolveRecipients(subscription.recipients.toList(), event)
            if (recipientIds.isEmpty()) continue

            val users = userRepository.findAllById(recipientIds)
                .filter { it.tenantId == event.tenantId && it.isActive }
                .associateBy { it.id!! }

            for (userId in recipientIds) {
                val user = users[userId] ?: continue
                for (channel in subscription.channels) {
                    try {
                        val recipientAddress = when (channel) {
                            NotificationChannel.EMAIL -> user.email
                            NotificationChannel.SMS -> user.phone
                            NotificationChannel.IN_APP -> null
                        }
                        notificationService.send(
                            tenantId = event.tenantId,
                            userId = userId,
                            recipientEmail = recipientAddress,
                            type = event.eventType.toNotificationType(),
                            channel = channel,
                            title = event.title,
                            message = event.message,
                            referenceType = event.referenceType,
                            referenceId = event.referenceId
                        )
                        deliveries++
                    } catch (e: Exception) {
                        log.warn(
                            "Failed subscription notification delivery for subscription {} user {} channel {}: {}",
                            subscription.id,
                            userId,
                            channel,
                            e.message
                        )
                    }
                }
            }
        }
        return deliveries
    }

    private fun resolveRecipients(
        recipients: List<com.credilink.entity.NotificationSubscriptionRecipient>,
        event: NotificationEvent
    ): Set<UUID> {
        val portfolioId = event.portfolioId

        val directUsers = recipients
            .filter { it.subscriberType == NotificationSubscriberType.USER }
            .mapNotNull { it.subscriberId }

        val roleIds = recipients
            .filter { it.subscriberType == NotificationSubscriberType.ROLE }
            .mapNotNull { it.subscriberId }
            .toSet()

        val roleUsers = if (roleIds.isEmpty()) {
            emptyList()
        } else {
            portfolioMemberRepository.findByPortfolioIdWithRole(portfolioId)
                .filter { it.portfolioRole?.id in roleIds }
                .filter { it.status.equals("ACTIVE", ignoreCase = true) || it.status.equals("ACCEPTED", ignoreCase = true) }
                .mapNotNull { it.userId }
        }

        // Dynamic recipients — resolve from event context. Each type contributes 0 or 1 user.
        // Missing context (e.g. LOAN_CREATOR on an event with no loanCreatedBy) silently
        // contributes nothing; the subscription stays valid but is a no-op for that event.
        val needsOwner = recipients.any { it.subscriberType == NotificationSubscriberType.PORTFOLIO_OWNER }
        val ownerUserId = if (needsOwner) {
            tenantRepository.findById(event.tenantId).orElse(null)?.ownerUserId
        } else null

        val dynamicUsers = mutableListOf<UUID>()
        for (recipient in recipients) {
            when (recipient.subscriberType) {
                NotificationSubscriberType.PORTFOLIO_OWNER -> ownerUserId?.let { dynamicUsers.add(it) }
                NotificationSubscriberType.LOAN_CREATOR -> event.loanCreatedBy?.let { dynamicUsers.add(it) }
                NotificationSubscriberType.LOAN_ASSIGNEE -> event.loanAssignedTo?.let { dynamicUsers.add(it) }
                NotificationSubscriberType.TASK_ASSIGNEE -> event.taskAssignedTo?.let { dynamicUsers.add(it) }
                NotificationSubscriberType.USER, NotificationSubscriberType.ROLE -> { /* handled above */ }
            }
        }

        return (directUsers + roleUsers + dynamicUsers).toSet()
    }

    private fun NotificationSubscription.matchesOffset(event: NotificationEvent): Boolean {
        if (event.eventType.offsetMode == NotificationOffsetMode.NONE) return true
        val configuredOffset = conditions?.let {
            runCatching {
                objectMapper.readValue(it, NotificationSubscriptionConditions::class.java).offsetDays
            }.getOrNull()
        } ?: event.eventType.defaultOffsetDays
        return configuredOffset == event.offsetDays
    }

    private fun NotificationEventType.toNotificationType(): NotificationType = when (this) {
        NotificationEventType.LOAN_APPROVAL_REQUESTED -> NotificationType.LOAN_APPROVAL_REQUESTED
        NotificationEventType.LOAN_APPROVED -> NotificationType.LOAN_APPROVAL_GRANTED
        NotificationEventType.LOAN_REJECTED -> NotificationType.LOAN_APPROVAL_REJECTED
        NotificationEventType.REPAYMENT_COMPLETED -> NotificationType.PAYMENT_RECEIVED
        NotificationEventType.REPAYMENT_SCHEDULED,
        NotificationEventType.REPAYMENT_DUE_SOON -> NotificationType.REPAYMENT_REMINDER
        NotificationEventType.REPAYMENT_MISSED,
        NotificationEventType.LOAN_OVERDUE -> NotificationType.OVERDUE_ALERT
        NotificationEventType.LOAN_MATURING_SOON -> NotificationType.MATURITY_WARNING
        NotificationEventType.TASK_ASSIGNED -> NotificationType.TASK_ASSIGNED
        NotificationEventType.TASK_DUE_SOON,
        NotificationEventType.TASK_OVERDUE -> NotificationType.TASK_REMINDER
        else -> NotificationType.SYSTEM_ALERT
    }
}
