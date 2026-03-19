package com.credilink.service

import com.credilink.dto.response.NotificationResponse
import com.credilink.dto.response.PaginationInfo
import com.credilink.entity.Notification
import com.credilink.enums.DeliveryStatus
import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationType
import com.credilink.exception.ResourceNotFoundException
import com.credilink.mapper.toResponse
import com.credilink.messaging.MessagingFactory
import com.credilink.repository.NotificationRepository
import org.slf4j.LoggerFactory
import org.springframework.data.domain.Pageable
import org.springframework.messaging.simp.SimpMessagingTemplate
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class NotificationService(
    private val notificationRepository: NotificationRepository,
    private val emailService: EmailService,
    private val messagingFactory: MessagingFactory,
    private val messagingTemplate: SimpMessagingTemplate
) {
    private val log = LoggerFactory.getLogger(javaClass)

    @Transactional(readOnly = true)
    fun getNotifications(userId: UUID, pageable: Pageable): Pair<List<NotificationResponse>, PaginationInfo> {
        val page = notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable)
        return Pair(
            page.content.map { it.toResponse() },
            PaginationInfo(page.number, page.size, page.totalElements, page.totalPages, page.isFirst, page.isLast)
        )
    }

    @Transactional(readOnly = true)
    fun getUnreadCount(userId: UUID): Long {
        return notificationRepository.countByUserIdAndIsReadFalse(userId)
    }

    @Transactional
    fun markAsRead(notificationId: UUID, userId: UUID): NotificationResponse {
        val notification = notificationRepository.findById(notificationId)
            .orElseThrow { ResourceNotFoundException("Notification not found") }
        if (notification.userId != userId) {
            throw ResourceNotFoundException("Notification not found")
        }
        notification.isRead = true
        return notificationRepository.save(notification).toResponse()
    }

    @Transactional
    fun markAllAsRead(userId: UUID): Int {
        val unread = notificationRepository.findByUserIdAndIsReadFalse(userId)
        unread.forEach { it.isRead = true }
        notificationRepository.saveAll(unread)
        return unread.size
    }

    @Transactional
    fun send(
        tenantId: UUID,
        userId: UUID,
        recipientEmail: String?,
        type: NotificationType,
        channel: NotificationChannel,
        title: String,
        message: String,
        referenceType: String? = null,
        referenceId: UUID? = null
    ): Notification {
        val notification = Notification().apply {
            this.tenantId = tenantId
            this.userId = userId
            this.type = type
            this.channel = channel
            this.title = title
            this.message = message
            this.referenceType = referenceType
            this.referenceId = referenceId
            this.deliveryStatus = DeliveryStatus.PENDING
        }

        when (channel) {
            NotificationChannel.EMAIL -> {
                if (!recipientEmail.isNullOrBlank()) {
                    try {
                        emailService.sendNotificationEmail(tenantId, recipientEmail, title, message)
                        notification.deliveryStatus = DeliveryStatus.SENT
                        notification.sentAt = Instant.now()
                    } catch (e: org.springframework.mail.MailException) {
                        log.warn("Failed to send email notification to {}", recipientEmail, e)
                        notification.deliveryStatus = DeliveryStatus.FAILED
                    } catch (e: Exception) {
                        log.warn("Unexpected failure sending email notification to {}", recipientEmail, e)
                        notification.deliveryStatus = DeliveryStatus.FAILED
                    }
                }
            }
            NotificationChannel.IN_APP -> {
                notification.deliveryStatus = DeliveryStatus.DELIVERED
                notification.sentAt = Instant.now()
            }
            NotificationChannel.SMS -> {
                if (!recipientEmail.isNullOrBlank()) {
                    // recipientEmail is used as phone number for SMS
                    try {
                        val smsSender = messagingFactory.tenantSmsSender(tenantId)
                        if (smsSender != null) {
                            smsSender.send(recipientEmail, message)
                            notification.deliveryStatus = DeliveryStatus.SENT
                            notification.sentAt = Instant.now()
                        } else {
                            log.warn("SMS not configured for tenant {}, notification will be stored as PENDING", tenantId)
                        }
                    } catch (e: Exception) {
                        log.warn("Failed to send SMS to {}", recipientEmail, e)
                        notification.deliveryStatus = DeliveryStatus.FAILED
                    }
                }
            }
        }

        val saved = notificationRepository.save(notification)

        // Send real-time notification via WebSocket
        try {
            messagingTemplate.convertAndSend(
                "/topic/notifications/${userId}",
                saved.toResponse()
            )
        } catch (e: org.springframework.messaging.MessagingException) {
            log.warn("Failed to send WebSocket notification to user {}", userId, e)
        } catch (e: Exception) {
            log.warn("Unexpected failure sending WebSocket notification to user {}", userId, e)
        }

        return saved
    }

    @Transactional
    fun sendInApp(
        tenantId: UUID,
        userId: UUID,
        type: NotificationType,
        title: String,
        message: String,
        referenceType: String? = null,
        referenceId: UUID? = null
    ): Notification {
        return send(tenantId, userId, null, type, NotificationChannel.IN_APP, title, message, referenceType, referenceId)
    }
}
