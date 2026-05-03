package com.credilink.iam

import com.credilink.messaging.EmailSender
import com.credilink.messaging.MessagingFactory
import dev.mpofusindie.iam.spi.IamNotification
import dev.mpofusindie.iam.spi.NotificationChannel
import dev.mpofusindie.iam.spi.NotificationType
import io.mockk.every
import io.mockk.mockk
import io.mockk.verify
import org.junit.jupiter.api.Test

class RepayIntelNotificationSenderTest {

    private val emailSender = mockk<EmailSender>(relaxed = true)
    private val messagingFactory = mockk<MessagingFactory> {
        every { platformEmailSender() } returns emailSender
    }
    private val sender = RepayIntelNotificationSender(messagingFactory)

    @Test
    fun `sends email via platform email sender`() {
        val notification = IamNotification(
            to = "user@test.com",
            channel = NotificationChannel.EMAIL,
            type = NotificationType.PASSWORD_RESET,
            subject = "Reset your password",
            body = "<p>Click here to reset</p>"
        )

        sender.send(notification)

        verify { emailSender.send("user@test.com", "Reset your password", "<p>Click here to reset</p>") }
    }

    @Test
    fun `handles email send failure gracefully`() {
        every { emailSender.send(any(), any(), any(), any(), any()) } throws RuntimeException("SMTP down")

        val notification = IamNotification(
            to = "user@test.com",
            channel = NotificationChannel.EMAIL,
            type = NotificationType.TWO_FACTOR_SETUP,
            subject = "2FA Setup",
            body = "Your code"
        )

        // Should not throw
        sender.send(notification)
    }

    @Test
    fun `SMS channel does not throw`() {
        val notification = IamNotification(
            to = "+1234567890",
            channel = NotificationChannel.SMS,
            type = NotificationType.PASSWORD_RESET,
            subject = "Reset",
            body = "Code: 123456"
        )

        // Should not throw, just logs warning
        sender.send(notification)

        verify(exactly = 0) { emailSender.send(any(), any(), any(), any(), any()) }
    }
}
