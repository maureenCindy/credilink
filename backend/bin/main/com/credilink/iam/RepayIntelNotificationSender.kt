package com.credilink.iam

import com.credilink.messaging.MessagingFactory
import dev.mpofusindie.iam.spi.IamNotification
import dev.mpofusindie.iam.spi.IamNotificationSender
import dev.mpofusindie.iam.spi.NotificationChannel
import org.slf4j.LoggerFactory
import org.springframework.stereotype.Component

/**
 * Routes IAM notification delivery through RepayIntel's messaging infrastructure.
 *
 * IAM triggers notifications for password reset, 2FA setup, account deactivation,
 * and new device logins. These are platform-level (not tenant-scoped) so we use
 * the MessagingFactory directly for email delivery.
 *
 * SMS channel is logged but not yet implemented.
 */
@Component
class RepayIntelNotificationSender(
    private val messagingFactory: MessagingFactory
) : IamNotificationSender {

    private val log = LoggerFactory.getLogger(javaClass)

    override fun send(notification: IamNotification) {
        when (notification.channel) {
            NotificationChannel.EMAIL -> {
                try {
                    val sender = messagingFactory.platformEmailSender()
                    sender.send(notification.to, notification.subject, notification.body)
                    log.info("IAM notification sent to {}: type={}", notification.to, notification.type)
                } catch (e: Exception) {
                    log.error("Failed to send IAM notification to {}: {}", notification.to, e.message)
                }
            }
            NotificationChannel.SMS -> {
                log.warn("SMS notifications not yet implemented. Skipping: to={}, type={}", notification.to, notification.type)
            }
        }
    }
}
