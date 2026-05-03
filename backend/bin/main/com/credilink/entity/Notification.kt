package com.credilink.entity

import com.credilink.enums.DeliveryStatus
import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationType
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "notifications")
class Notification : TenantAwareBaseEntity() {

    @Column(name = "user_id", nullable = false)
    var userId: UUID? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false)
    var type: NotificationType? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "channel", nullable = false)
    var channel: NotificationChannel? = null

    @Column(name = "title", nullable = false, length = 255)
    var title: String? = null

    @Column(name = "message", nullable = false, columnDefinition = "TEXT")
    var message: String? = null

    @Column(name = "reference_type", length = 50)
    var referenceType: String? = null

    @Column(name = "reference_id")
    var referenceId: UUID? = null

    @Column(name = "is_read", nullable = false)
    var isRead: Boolean = false

    @Column(name = "sent_at")
    var sentAt: Instant? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "delivery_status", nullable = false)
    var deliveryStatus: DeliveryStatus = DeliveryStatus.PENDING
}
