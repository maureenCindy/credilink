package com.credilink.entity

import com.credilink.enums.SubscriptionTier
import com.credilink.enums.TenantStatus
import jakarta.persistence.*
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

    @Column(name = "auto_send_agreement", nullable = false)
    var autoSendAgreement: Boolean = true

    @Column(name = "timezone", length = 50)
    var timezone: String = "Africa/Harare"

    @Column(name = "notification_channel", length = 50)
    var notificationChannel: String = "email"

    @Column(name = "date_format", length = 50)
    var dateFormat: String = "DD/MM/YYYY"

    @Column(name = "number_format", length = 50)
    var numberFormat: String = "1,234.56"

    @Column(name = "agreement_mode", length = 30)
    var agreementMode: String = "NONE"

    @Column(name = "allow_external_upload", nullable = false)
    var allowExternalUpload: Boolean = false

    @Column(name = "agreement_template_file_name", length = 255)
    var agreementTemplateFileName: String? = null

    @Column(name = "agreement_template_file_path", length = 500)
    var agreementTemplateFilePath: String? = null

    @Column(name = "agreement_template_uploaded_at")
    var agreementTemplateUploadedAt: java.time.Instant? = null

    @Column(name = "onboarding_completed", nullable = false)
    var onboardingCompleted: Boolean = false

    @Column(name = "task_reminder_days_before", nullable = false)
    var taskReminderDaysBefore: Int = 3

    @Column(name = "brand_color", length = 7)
    var brandColor: String = "#18181b"

    @Column(name = "logo_url", length = 500)
    var logoUrl: String? = null
}
