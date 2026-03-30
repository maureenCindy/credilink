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

    @Column(name = "preferred_currency", length = 3)
    var preferredCurrency: String = "USD"

    @Column(name = "country", length = 50)
    var country: String? = null

    @Column(name = "phone", length = 20)
    var phone: String? = null

    @Column(name = "timezone", length = 50)
    var timezone: String = "Africa/Harare"

    @Column(name = "notification_channel", length = 50)
    var notificationChannel: String = "email"

    @Column(name = "date_format", length = 50)
    var dateFormat: String = "DD/MM/YYYY"

    @Column(name = "number_format", length = 50)
    var numberFormat: String = "1,234.56"

    @Column(name = "task_reminder_days_before", nullable = false)
    var taskReminderDaysBefore: Int = 3

    @Column(name = "tagline", length = 255)
    var tagline: String? = null

    @Column(name = "fiscal_year_start_month")
    var fiscalYearStartMonth: Int = 1

    @Column(name = "brand_color", length = 7)
    var brandColor: String = "#18181b"

    @Column(name = "logo_url", length = 500)
    var logoUrl: String? = null

    // ── Risk threshold defaults (cascade to new portfolios) ──

    @Column(name = "default_verdict_green_max_rate", precision = 5, scale = 2)
    var defaultVerdictGreenMaxRate: BigDecimal = BigDecimal("6.00")

    @Column(name = "default_verdict_green_max_tenor")
    var defaultVerdictGreenMaxTenor: Int = 12

    @Column(name = "default_verdict_amber_max_rate", precision = 5, scale = 2)
    var defaultVerdictAmberMaxRate: BigDecimal = BigDecimal("10.00")

    @Column(name = "default_verdict_amber_max_tenor")
    var defaultVerdictAmberMaxTenor: Int = 24

    // ── Reminder defaults (cascade to new portfolios) ──

    @Column(name = "default_quiet_hours_start", length = 5)
    var defaultQuietHoursStart: String = "22:00"

    @Column(name = "default_quiet_hours_end", length = 5)
    var defaultQuietHoursEnd: String = "07:00"

    @Column(name = "default_max_reminders_per_loan")
    var defaultMaxRemindersPerLoan: Int = 5
}
