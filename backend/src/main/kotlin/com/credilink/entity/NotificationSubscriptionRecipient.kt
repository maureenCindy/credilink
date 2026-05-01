package com.credilink.entity

import com.credilink.enums.NotificationSubscriberType
import jakarta.persistence.*
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "notification_subscription_recipients",
    uniqueConstraints = [
        UniqueConstraint(
            name = "uk_notification_subscription_recipient",
            columnNames = ["subscription_id", "subscriber_type", "subscriber_id"]
        )
    ]
)
class NotificationSubscriptionRecipient {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "subscription_id", nullable = false)
    var subscription: NotificationSubscription? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "subscriber_type", nullable = false, length = 20)
    var subscriberType: NotificationSubscriberType = NotificationSubscriberType.USER

    /**
     * UUID for static types (USER, ROLE). NULL for dynamic types (PORTFOLIO_OWNER,
     * LOAN_CREATOR, LOAN_ASSIGNEE, TASK_ASSIGNEE) where the recipient resolves from
     * the event context at fire time.
     */
    @Column(name = "subscriber_id")
    var subscriberId: UUID? = null

    @Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant = Instant.now()
}
