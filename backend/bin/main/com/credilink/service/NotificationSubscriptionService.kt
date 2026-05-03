package com.credilink.service

import com.credilink.entity.NotificationSubscription
import com.credilink.entity.NotificationSubscriptionRecipient
import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationEventType
import com.credilink.enums.NotificationOffsetMode
import com.credilink.enums.NotificationSubscriberType
import com.credilink.exception.BadRequestException
import com.credilink.exception.ResourceNotFoundException
import com.credilink.repository.NotificationSubscriptionRepository
import com.credilink.repository.PortfolioRepository
import com.credilink.repository.PortfolioRoleRepository
import com.credilink.repository.UserRepository
import com.fasterxml.jackson.databind.ObjectMapper
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

data class NotificationSubscriptionRecipientRequest(
    val subscriberType: NotificationSubscriberType,
    /** Required for USER/ROLE; must be null for dynamic types (PORTFOLIO_OWNER, LOAN_CREATOR, …). */
    val subscriberId: UUID? = null
)

data class NotificationSubscriptionConditions(
    val offsetDays: Int? = null
)

data class CreateNotificationSubscriptionRequest(
    val name: String,
    val eventType: NotificationEventType,
    val channels: Set<NotificationChannel> = setOf(NotificationChannel.IN_APP),
    val recipients: List<NotificationSubscriptionRecipientRequest>,
    val conditions: NotificationSubscriptionConditions? = null
)

data class UpdateNotificationSubscriptionRequest(
    val name: String? = null,
    val eventType: NotificationEventType? = null,
    val channels: Set<NotificationChannel>? = null,
    val recipients: List<NotificationSubscriptionRecipientRequest>? = null,
    val conditions: NotificationSubscriptionConditions? = null,
    val isActive: Boolean? = null
)

data class NotificationSubscriptionRecipientResponse(
    val id: String,
    val subscriberType: NotificationSubscriberType,
    /** Empty string for dynamic types (resolved at fire time, no UUID to expose). */
    val subscriberId: String,
    val label: String?
)

data class NotificationSubscriptionResponse(
    val id: String,
    val portfolioId: String,
    val name: String,
    val eventType: NotificationEventType,
    val channels: Set<NotificationChannel>,
    val recipients: List<NotificationSubscriptionRecipientResponse>,
    val conditions: NotificationSubscriptionConditions?,
    val isActive: Boolean,
    val createdAt: String?,
    val updatedAt: String?
)

@Service
class NotificationSubscriptionService(
    private val subscriptionRepository: NotificationSubscriptionRepository,
    private val portfolioRepository: PortfolioRepository,
    private val portfolioRoleRepository: PortfolioRoleRepository,
    private val userRepository: UserRepository,
    private val objectMapper: ObjectMapper
) {

    @Transactional(readOnly = true)
    fun getSubscriptions(portfolioId: UUID, tenantId: UUID): List<NotificationSubscriptionResponse> {
        portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        return subscriptionRepository.findByPortfolioIdAndTenantIdOrderByCreatedAtAsc(portfolioId, tenantId)
            .map { it.toResponse() }
    }

    @Transactional
    fun createSubscription(
        portfolioId: UUID,
        tenantId: UUID,
        request: CreateNotificationSubscriptionRequest
    ): NotificationSubscriptionResponse {
        val portfolio = portfolioRepository.findByIdAndTenantId(portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Portfolio not found")
        validateName(request.name)
        validateConfigurableEvent(request.eventType)
        validateChannels(request.channels)
        val conditions = validateAndNormalizeConditions(request.eventType, request.conditions)
        val recipients = buildRecipients(portfolioId, tenantId, request.recipients)

        val subscription = NotificationSubscription().apply {
            this.tenantId = tenantId
            this.portfolio = portfolio
            this.name = request.name.trim()
            this.eventType = request.eventType
            this.channels = request.channels.toMutableSet()
            this.conditions = serializeConditions(conditions)
        }
        subscription.replaceRecipients(recipients)

        return subscriptionRepository.save(subscription).toResponse()
    }

    @Transactional
    fun updateSubscription(
        portfolioId: UUID,
        subscriptionId: UUID,
        tenantId: UUID,
        request: UpdateNotificationSubscriptionRequest
    ): NotificationSubscriptionResponse {
        val subscription = subscriptionRepository.findByIdAndPortfolioIdAndTenantId(subscriptionId, portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Notification subscription not found")

        request.name?.let {
            validateName(it)
            subscription.name = it.trim()
        }
        request.eventType?.let {
            validateConfigurableEvent(it)
            subscription.eventType = it
        }
        request.channels?.let {
            validateChannels(it)
            subscription.channels = it.toMutableSet()
        }
        request.recipients?.let {
            subscription.replaceRecipients(buildRecipients(portfolioId, tenantId, it))
        }
        val eventType = request.eventType ?: subscription.eventType
        val currentConditions = deserializeConditions(subscription.conditions)
        val nextConditions = if (request.eventType != null || request.conditions != null) {
            validateAndNormalizeConditions(eventType, request.conditions ?: currentConditions)
        } else {
            currentConditions
        }
        subscription.conditions = serializeConditions(nextConditions)
        request.isActive?.let { subscription.isActive = it }

        return subscriptionRepository.save(subscription).toResponse()
    }

    @Transactional
    fun deleteSubscription(portfolioId: UUID, subscriptionId: UUID, tenantId: UUID) {
        val subscription = subscriptionRepository.findByIdAndPortfolioIdAndTenantId(subscriptionId, portfolioId, tenantId)
            ?: throw ResourceNotFoundException("Notification subscription not found")
        subscriptionRepository.delete(subscription)
    }

    private fun buildRecipients(
        portfolioId: UUID,
        tenantId: UUID,
        recipients: List<NotificationSubscriptionRecipientRequest>
    ): List<NotificationSubscriptionRecipient> {
        if (recipients.isEmpty()) {
            throw BadRequestException("At least one recipient is required")
        }

        return recipients.distinctBy { it.subscriberType to it.subscriberId }.map { recipient ->
            when (recipient.subscriberType) {
                NotificationSubscriberType.USER -> {
                    val userId = recipient.subscriberId
                        ?: throw BadRequestException("USER recipient requires a subscriber id")
                    val user = userRepository.findById(userId).orElse(null)
                        ?: throw BadRequestException("User recipient not found: $userId")
                    if (user.tenantId != tenantId || !user.isActive) {
                        throw BadRequestException("User recipient is not active in this tenant: $userId")
                    }
                }
                NotificationSubscriberType.ROLE -> {
                    val roleId = recipient.subscriberId
                        ?: throw BadRequestException("ROLE recipient requires a subscriber id")
                    val role = portfolioRoleRepository.findById(roleId).orElse(null)
                        ?: throw BadRequestException("Role recipient not found: $roleId")
                    if (role.portfolio?.id != portfolioId) {
                        throw BadRequestException("Role recipient does not belong to this portfolio: $roleId")
                    }
                }
                // Dynamic types resolve at fire time from event context; no subscriberId is
                // expected. Reject any caller trying to attach one — silently ignoring would
                // mask a frontend bug.
                NotificationSubscriberType.PORTFOLIO_OWNER,
                NotificationSubscriberType.LOAN_CREATOR,
                NotificationSubscriberType.LOAN_ASSIGNEE,
                NotificationSubscriberType.TASK_ASSIGNEE -> {
                    if (recipient.subscriberId != null) {
                        throw BadRequestException("${recipient.subscriberType} is dynamic and must not have a subscriber id")
                    }
                }
            }
            NotificationSubscriptionRecipient().apply {
                this.subscriberType = recipient.subscriberType
                this.subscriberId = recipient.subscriberId
            }
        }
    }

    private fun validateName(name: String) {
        if (name.isBlank()) throw BadRequestException("Subscription name is required")
        if (name.length > 120) throw BadRequestException("Subscription name must be at most 120 characters")
    }

    private fun validateChannels(channels: Set<NotificationChannel>) {
        if (channels.isEmpty()) throw BadRequestException("At least one notification channel is required")
    }

    private fun validateConfigurableEvent(eventType: NotificationEventType) {
        if (!eventType.configurable) {
            throw BadRequestException("${eventType.name} is an internal event and cannot be configured")
        }
    }

    private fun validateAndNormalizeConditions(
        eventType: NotificationEventType,
        conditions: NotificationSubscriptionConditions?
    ): NotificationSubscriptionConditions? {
        return when (eventType.offsetMode) {
            NotificationOffsetMode.NONE -> {
                if (conditions?.offsetDays != null) {
                    throw BadRequestException("${eventType.name} is an alert and does not support offset days")
                }
                null
            }
            NotificationOffsetMode.BEFORE,
            NotificationOffsetMode.AFTER -> {
                val offsetDays = conditions?.offsetDays ?: eventType.defaultOffsetDays
                    ?: throw BadRequestException("${eventType.name} requires offset days")
                if (offsetDays !in 0..60) {
                    throw BadRequestException("Offset days must be between 0 and 60")
                }
                NotificationSubscriptionConditions(offsetDays = offsetDays)
            }
        }
    }

    private fun serializeConditions(conditions: NotificationSubscriptionConditions?): String? {
        return conditions?.let { objectMapper.writeValueAsString(it) }
    }

    private fun deserializeConditions(raw: String?): NotificationSubscriptionConditions? {
        if (raw.isNullOrBlank()) return null
        return runCatching { objectMapper.readValue(raw, NotificationSubscriptionConditions::class.java) }
            .getOrNull()
    }

    private fun NotificationSubscription.toResponse(): NotificationSubscriptionResponse {
        val userIds = recipients
            .filter { it.subscriberType == NotificationSubscriberType.USER }
            .mapNotNull { it.subscriberId }
        val roleIds = recipients
            .filter { it.subscriberType == NotificationSubscriberType.ROLE }
            .mapNotNull { it.subscriberId }
        val userLabels = if (userIds.isEmpty()) {
            emptyMap()
        } else {
            userRepository.findAllById(userIds).associate { user ->
                user.id!! to listOfNotNull(user.firstName, user.lastName).joinToString(" ").ifBlank { user.email ?: "" }
            }
        }
        val roleLabels = if (roleIds.isEmpty()) {
            emptyMap()
        } else {
            portfolioRoleRepository.findAllById(roleIds).associate { role -> role.id!! to role.name }
        }

        return NotificationSubscriptionResponse(
            id = id.toString(),
            portfolioId = portfolioId().toString(),
            name = name,
            eventType = eventType,
            channels = channels.toSet(),
            recipients = recipients.sortedWith(compareBy({ it.subscriberType.name }, { it.subscriberId?.toString() ?: "" }))
                .map {
                    NotificationSubscriptionRecipientResponse(
                        id = it.id.toString(),
                        subscriberType = it.subscriberType,
                        subscriberId = it.subscriberId?.toString() ?: "",
                        label = when (it.subscriberType) {
                            NotificationSubscriberType.USER -> userLabels[it.subscriberId]
                            NotificationSubscriberType.ROLE -> roleLabels[it.subscriberId]
                            NotificationSubscriberType.PORTFOLIO_OWNER -> "Portfolio Owner"
                            NotificationSubscriberType.LOAN_CREATOR -> "Loan creator"
                            NotificationSubscriberType.LOAN_ASSIGNEE -> "Loan assignee"
                            NotificationSubscriberType.TASK_ASSIGNEE -> "Task assignee"
                        }
                    )
                },
            conditions = deserializeConditions(conditions),
            isActive = isActive,
            createdAt = createdAt?.toString(),
            updatedAt = updatedAt?.toString()
        )
    }
}
