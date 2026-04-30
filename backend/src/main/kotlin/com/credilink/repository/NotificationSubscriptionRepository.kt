package com.credilink.repository

import com.credilink.entity.NotificationSubscription
import com.credilink.enums.NotificationEventType
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface NotificationSubscriptionRepository : JpaRepository<NotificationSubscription, UUID> {
    fun findByPortfolioIdAndTenantIdOrderByCreatedAtAsc(portfolioId: UUID, tenantId: UUID): List<NotificationSubscription>
    fun findByIdAndPortfolioIdAndTenantId(id: UUID, portfolioId: UUID, tenantId: UUID): NotificationSubscription?
    fun findByEventTypeAndIsActiveTrue(eventType: NotificationEventType): List<NotificationSubscription>
    fun findByPortfolioIdAndTenantIdAndEventTypeAndIsActiveTrue(
        portfolioId: UUID,
        tenantId: UUID,
        eventType: NotificationEventType
    ): List<NotificationSubscription>
}
