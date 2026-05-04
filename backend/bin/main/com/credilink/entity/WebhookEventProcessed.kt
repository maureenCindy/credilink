package com.credilink.entity

import jakarta.persistence.*
import org.springframework.data.annotation.CreatedDate
import org.springframework.data.jpa.domain.support.AuditingEntityListener
import java.time.Instant
import java.util.UUID

/**
 * Idempotency ledger for inbound webhooks. A row's existence proves we've already
 * processed (provider, eventId), so a duplicate delivery becomes a 200-OK no-op.
 *
 * Not tenant-scoped: the webhook arrives before we know the tenant. The unique
 * constraint on (provider, event_id) is what keeps duplicates out — the body of
 * the row is informational.
 */
@Entity
@Table(name = "webhook_events_processed")
@EntityListeners(AuditingEntityListener::class)
class WebhookEventProcessed {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    var id: UUID? = null

    @Column(name = "provider", nullable = false, length = 50)
    var provider: String? = null

    @Column(name = "event_id", nullable = false, length = 255)
    var eventId: String? = null

    @Column(name = "event_type", length = 100)
    var eventType: String? = null

    @CreatedDate
    @Column(name = "processed_at", nullable = false, updatable = false)
    var processedAt: Instant? = null
}
