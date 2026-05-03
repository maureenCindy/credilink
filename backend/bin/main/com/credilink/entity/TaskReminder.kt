package com.credilink.entity

import com.credilink.enums.NotificationChannel
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "task_reminders")
class TaskReminder : TenantAwareBaseEntity() {

    @Column(name = "task_id", nullable = false)
    var taskId: UUID? = null

    @Column(name = "user_id", nullable = false)
    var userId: UUID? = null

    @Column(name = "scheduled_at", nullable = false)
    var scheduledAt: Instant? = null

    @Column(name = "sent_at")
    var sentAt: Instant? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "channel", nullable = false, length = 10)
    var channel: NotificationChannel = NotificationChannel.IN_APP
}
