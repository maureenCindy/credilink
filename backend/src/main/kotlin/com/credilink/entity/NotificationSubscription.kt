package com.credilink.entity

import com.credilink.enums.NotificationChannel
import com.credilink.enums.NotificationEventType
import jakarta.persistence.*
import org.hibernate.annotations.JdbcTypeCode
import org.hibernate.type.SqlTypes
import java.util.UUID

@Entity
@Table(
    name = "notification_subscriptions",
    uniqueConstraints = [
        UniqueConstraint(
            name = "uk_notification_subscription_name",
            columnNames = ["portfolio_id", "name"]
        )
    ]
)
class NotificationSubscription : TenantAwareBaseEntity() {

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "portfolio_id", nullable = false)
    var portfolio: Portfolio? = null

    @Column(name = "name", nullable = false, length = 120)
    var name: String = ""

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 50)
    var eventType: NotificationEventType = NotificationEventType.TASK_ASSIGNED

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
        name = "notification_subscription_channels",
        joinColumns = [JoinColumn(name = "subscription_id")]
    )
    @Enumerated(EnumType.STRING)
    @Column(name = "channel", nullable = false, length = 20)
    var channels: MutableSet<NotificationChannel> = mutableSetOf(NotificationChannel.IN_APP)

    @OneToMany(
        mappedBy = "subscription",
        cascade = [CascadeType.ALL],
        orphanRemoval = true,
        fetch = FetchType.EAGER
    )
    var recipients: MutableSet<NotificationSubscriptionRecipient> = mutableSetOf()

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "conditions", columnDefinition = "jsonb")
    var conditions: String? = null

    @Column(name = "is_active", nullable = false)
    var isActive: Boolean = true

    fun replaceRecipients(nextRecipients: Collection<NotificationSubscriptionRecipient>) {
        recipients.clear()
        nextRecipients.forEach { recipient ->
            recipient.subscription = this
            recipients.add(recipient)
        }
    }

    fun portfolioId(): UUID? = portfolio?.id
}
