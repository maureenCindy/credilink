package com.credilink.repository

import com.credilink.entity.WebhookEventProcessed
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface WebhookEventProcessedRepository : JpaRepository<WebhookEventProcessed, UUID> {
    fun existsByProviderAndEventId(provider: String, eventId: String): Boolean
}
