package com.credilink.entity

import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import jakarta.persistence.*
import java.math.BigDecimal
import java.util.UUID

@Entity(name = "AppTenant")
@Table(name = "tenants")
class Tenant : BaseEntity() {

    @Column(name = "name", nullable = false, length = 255)
    var name: String? = null

    @Column(name = "slug", nullable = false, unique = true, length = 100)
    var slug: String? = null

    @Enumerated(EnumType.STRING)
    @Column(name = "subscription_tier", nullable = false)
    var subscriptionTier: SubscriptionTier = SubscriptionTier.STARTER

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    var status: TenantStatus = TenantStatus.ACTIVE

    @Column(name = "owner_user_id")
    var ownerUserId: UUID? = null

    @Column(name = "country", length = 50)
    var country: String? = null

    @Column(name = "phone", length = 20)
    var phone: String? = null

    /** Days before a repayment task's due date when it auto-flips from PENDING → OPEN.
     *  Renamed from taskReminderDaysBefore — it never controlled reminders (those were
     *  collapsed into the notification subscription system), only the activation window.
     *  Read at runtime by NotificationScheduler; not user-configurable in v1 (the Advanced
     *  Settings UI that exposed it was removed when the surrounding tab was dropped). */
    @Column(name = "task_activation_days_before", nullable = false)
    var taskActivationDaysBefore: Int = 3

    @Column(name = "tagline", length = 255)
    var tagline: String? = null

    @Column(name = "brand_color", length = 7)
    var brandColor: String = "#18181b"

    @Column(name = "logo_url", length = 500)
    var logoUrl: String? = null
}
